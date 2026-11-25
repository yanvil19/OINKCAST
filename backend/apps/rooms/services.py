"""
Room business rules (BACKEND.md section 5, "Rooms").

- Max owned rooms: room creation locks the user's row before counting.
- Room full: joining locks the room row and checks member_count inside the lock.
- Deleting a room cancels and refunds its open predictions in the same transaction.
- Lock order is always: prediction → room → piggy banks (BACKEND.md section 3).
"""

import secrets

from django.db import transaction
from django.db.models import Case, IntegerField, Q, QuerySet, Value, When

from apps.accounts.models import User
from apps.common import clock
from apps.common.schemas import user_summary
from apps.moderation import services as moderation_services
from apps.moderation.models import FlaggedContent
from apps.piggybank import services as piggybank_services
from apps.predictions import services as prediction_services
from apps.predictions.models import Prediction
from apps.realtime import broadcast
from apps.rooms.errors import (
    InvalidInviteCodeError,
    InvalidMemberLimitError,
    InvalidModChangeError,
    InvalidRoomNameError,
    OwnerCannotLeaveError,
    RoomFullError,
    RoomNotFoundError,
    TooManyRoomsError,
)
from apps.rooms.models import MEMBER_LIMIT_LOWEST, ROOM_NAME_MAX_LENGTH, Room, RoomMembership
from apps.rooms.permissions import Role, get_membership, require_room_role
from apps.sitesettings.models import SystemSettings
from apps.sitesettings.services import ensure_not_in_maintenance, get_system_settings

# Invite codes look like BUNNY-7KQ2MX: a cute word plus 6 random characters
# without look-alike characters (no 0/O, 1/I/L). About 36 bits of randomness.
INVITE_WORDS = (
    "BUNNY",
    "PIGGY",
    "MOCHI",
    "BOBA",
    "TOFU",
    "PEACH",
    "CLOUD",
    "SPROUT",
    "HONEY",
    "BERRY",
    "COOKIE",
    "MANGO",
)
INVITE_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
INVITE_CODE_RANDOM_LENGTH = 6


# --- Helpers ----------------------------------------------------------------


def generate_invite_code() -> str:
    """A new, unused invite code like BUNNY-7KQ2MX."""
    while True:
        word = secrets.choice(INVITE_WORDS)
        random_part = "".join(secrets.choice(INVITE_CODE_ALPHABET) for _ in range(INVITE_CODE_RANDOM_LENGTH))
        invite_code = f"{word}-{random_part}"
        if not Room.objects.filter(invite_code=invite_code).exists():
            return invite_code


def normalize_invite_code(invite_code: str) -> str:
    """People may type codes in lower case or with spaces."""
    return invite_code.strip().upper().replace(" ", "")


def effective_member_limit(room: Room, system_settings: SystemSettings) -> int:
    """
    The most members the room can have right now. If an admin lowers the free
    limit, nobody is removed: rooms over it just can't take new members.
    """
    return min(room.member_limit, system_settings.free_room_member_limit)


def clean_room_name(name: str) -> str:
    cleaned_name = name.strip()
    if not cleaned_name or len(cleaned_name) > ROOM_NAME_MAX_LENGTH:
        raise InvalidRoomNameError()
    return cleaned_name


def ensure_member_limit_allowed(member_limit: int, system_settings: SystemSettings) -> None:
    highest_allowed = system_settings.free_room_member_limit
    if not MEMBER_LIMIT_LOWEST <= member_limit <= highest_allowed:
        raise InvalidMemberLimitError(
            f"Rooms can have {MEMBER_LIMIT_LOWEST} to {highest_allowed} members.",
            details={"lowest": MEMBER_LIMIT_LOWEST, "highest": highest_allowed},
        )


def get_room(room_id: int) -> Room:
    """A room that isn't deleted, or RoomNotFoundError."""
    room = Room.objects.filter(pk=room_id, deleted_at__isnull=True).first()
    if room is None:
        raise RoomNotFoundError()
    return room


def lock_room(room_id: int) -> Room:
    """Lock a room row that isn't deleted. Must run inside a transaction."""
    room = Room.objects.select_for_update().filter(pk=room_id, deleted_at__isnull=True).first()
    if room is None:
        raise RoomNotFoundError()
    return room


def count_owned_rooms(user: User) -> int:
    return RoomMembership.objects.filter(user=user, role=Role.OWNER, room__deleted_at__isnull=True).count()


# --- Creating and editing ---------------------------------------------------


def create_room(*, owner: User, name: str, visibility: str, member_limit: int) -> Room:
    """Create a room with `owner` as its owner (max owned rooms from system settings)."""
    ensure_not_in_maintenance()
    name = clean_room_name(name)
    system_settings = get_system_settings()
    ensure_member_limit_allowed(member_limit, system_settings)

    moderation = None
    if visibility == Room.Visibility.PUBLIC:
        moderation = moderation_services.check_public_text(author=owner, texts=[name])

    with transaction.atomic():
        # Lock the user's row, so two requests at once can't make one room too many.
        User.objects.select_for_update().get(pk=owner.pk)
        if count_owned_rooms(owner) >= system_settings.max_owned_rooms:
            raise TooManyRoomsError(details={"max_owned_rooms": system_settings.max_owned_rooms})

        room = Room.objects.create(
            name=name,
            visibility=visibility,
            invite_code=generate_invite_code(),
            member_limit=member_limit,
            member_count=1,
        )
        RoomMembership.objects.create(room=room, user=owner, role=Role.OWNER)

        if moderation is not None and moderation.needs_review:
            moderation_services.add_flagged_content(
                kind=FlaggedContent.Kind.ROOM_NAME, author=owner, text=name, room=room
            )
    return room


def update_room(
    *,
    user: User,
    room_id: int,
    name: str | None = None,
    visibility: str | None = None,
    member_limit: int | None = None,
) -> Room:
    """Edit name, visibility or member limit (owner only)."""
    room = get_room(room_id)
    require_room_role(user, room, Role.OWNER)
    system_settings = get_system_settings()
    if member_limit is not None:
        ensure_member_limit_allowed(member_limit, system_settings)

    new_name = clean_room_name(name) if name is not None else room.name
    new_visibility = visibility if visibility is not None else room.visibility
    name_changed = new_name != room.name
    becomes_public = new_visibility == Room.Visibility.PUBLIC and room.visibility != Room.Visibility.PUBLIC

    # Public room names are checked. When a private room becomes public its name
    # is checked; old predictions are not re-checked (BACKEND.md section 7).
    moderation = None
    if new_visibility == Room.Visibility.PUBLIC and (name_changed or becomes_public):
        moderation = moderation_services.check_public_text(author=user, texts=[new_name])

    with transaction.atomic():
        room = lock_room(room_id)
        require_room_role(user, room, Role.OWNER)

        if member_limit is not None:
            if member_limit < room.member_count:
                raise InvalidMemberLimitError(
                    "The member limit can't be lower than the number of members.",
                    details={"member_count": room.member_count},
                )
            room.member_limit = member_limit
        room.name = new_name
        room.visibility = new_visibility
        room.save(update_fields=["name", "visibility", "member_limit"])

        if moderation is not None and moderation.needs_review:
            moderation_services.add_flagged_content(
                kind=FlaggedContent.Kind.ROOM_NAME, author=user, text=new_name, room=room
            )
        broadcast.send_room_event_after_commit(room.pk, "room_updated", {"room_id": room.pk})
    return room


def make_new_invite_code(*, user: User, room_id: int) -> str:
    """Replace the invite code (owner only). The old code stops working right away."""
    with transaction.atomic():
        room = lock_room(room_id)
        require_room_role(user, room, Role.OWNER)
        room.invite_code = generate_invite_code()
        room.save(update_fields=["invite_code"])
    return room.invite_code


# --- Deleting ---------------------------------------------------------------


def delete_room_as_owner(*, user: User, room_id: int) -> None:
    """The owner deletes their room. Open predictions are cancelled and refunded."""
    room = get_room(room_id)
    require_room_role(user, room, Role.OWNER)
    close_room(room_id=room.pk, closed_by=user)


def close_room(*, room_id: int, closed_by: User | None) -> None:
    """
    Delete a room (owner, admin or account deletion): set deleted_at and cancel
    and refund every open prediction in it, all in one transaction.

    Lock order: predictions → room → piggy banks. Picks lock the room row too,
    so no pick can slip into a prediction of a room that is being closed.
    """
    with transaction.atomic():
        open_predictions = prediction_services.lock_open_predictions_in_room(room_id)
        room = Room.objects.select_for_update().filter(pk=room_id).first()
        if room is None or room.is_deleted:
            return

        coin_returns = []
        for prediction in open_predictions:
            coin_returns += prediction_services.cancel_locked_prediction(
                prediction,
                cancelled_by=closed_by,
                cancel_reason=Prediction.CancelReason.ROOM_DELETED,
            )
        piggybank_services.give_back_coins(coin_returns)

        room.deleted_at = clock.now()
        room.save(update_fields=["deleted_at"])
        broadcast.send_room_event_after_commit(room.pk, "room_deleted", {"room_id": room.pk})


# --- Joining and leaving ----------------------------------------------------


def join_room_by_invite_code(*, user: User, invite_code: str) -> Room:
    """Join a private (or public) room with its invite code."""
    room = Room.objects.filter(
        invite_code=normalize_invite_code(invite_code), deleted_at__isnull=True
    ).first()
    if room is None:
        raise InvalidInviteCodeError()
    return add_member(user=user, room_id=room.pk)


def join_public_room(*, user: User, room_id: int) -> Room:
    room = get_room(room_id)
    if room.visibility != Room.Visibility.PUBLIC:
        raise RoomNotFoundError()
    return add_member(user=user, room_id=room.pk)


def add_member(*, user: User, room_id: int) -> Room:
    """
    Add `user` to the room. Joining again does nothing. The room row is locked
    while checking member_count, so two people can't take the last spot at once.
    """
    with transaction.atomic():
        room = lock_room(room_id)
        if get_membership(user, room) is not None:
            return room

        if room.member_count >= effective_member_limit(room, get_system_settings()):
            raise RoomFullError()

        RoomMembership.objects.create(room=room, user=user, role=Role.MEMBER)
        room.member_count += 1
        room.save(update_fields=["member_count"])
        broadcast.send_room_event_after_commit(
            room.pk,
            "member_joined",
            {"member": user_summary(user), "member_count": room.member_count},
        )
    return room


def leave_room(*, user: User, room_id: int) -> None:
    """Leave a room. Owners can't leave: they delete the room instead."""
    with transaction.atomic():
        room = lock_room(room_id)
        membership = require_room_role(user, room, Role.MEMBER)
        if membership.role == Role.OWNER:
            raise OwnerCannotLeaveError()
        remove_membership(room, membership)


def remove_membership(room: Room, membership: RoomMembership) -> None:
    """Remove a membership from a locked room and tell the room. Picks stay."""
    member = membership.user
    membership.delete()
    room.member_count -= 1
    room.save(update_fields=["member_count"])
    broadcast.send_room_event_after_commit(
        room.pk,
        "member_left",
        {"member": user_summary(member), "member_count": room.member_count},
    )


def remove_all_memberships(*, user: User) -> None:
    """
    Remove the user from every room they're in (account deletion), freeing those
    spots. Must run inside the caller's transaction. Rooms are locked in id order.
    """
    memberships = (
        RoomMembership.objects.filter(user=user)
        .exclude(role=Role.OWNER, room__deleted_at__isnull=True)
        .select_related("user")
        .order_by("room_id")
    )
    for membership in memberships:
        room = Room.objects.select_for_update().get(pk=membership.room_id)
        if room.is_deleted:
            membership.delete()
            continue
        remove_membership(room, membership)


# --- Mods -------------------------------------------------------------------


def set_mod(*, owner: User, room_id: int, member_user_id: int, make_mod: bool) -> RoomMembership:
    """Make a member a mod, or a mod a member again (owner only)."""
    with transaction.atomic():
        room = lock_room(room_id)
        require_room_role(owner, room, Role.OWNER)

        membership = (
            RoomMembership.objects.select_related("user").filter(room=room, user_id=member_user_id).first()
        )
        if membership is None:
            raise InvalidModChangeError("That person isn't a member of this room.")
        if membership.role == Role.OWNER:
            raise InvalidModChangeError("The owner's role can't be changed.")

        membership.role = Role.MOD if make_mod else Role.MEMBER
        membership.save(update_fields=["role"])
        broadcast.send_room_event_after_commit(room.pk, "room_updated", {"room_id": room.pk})
    return membership


# --- Lists ------------------------------------------------------------------


def my_memberships(user: User) -> QuerySet[RoomMembership]:
    """Rooms I own or joined, newest first."""
    return (
        RoomMembership.objects.filter(user=user, room__deleted_at__isnull=True)
        .select_related("room", "room__coin_design")
        .order_by("-joined_at", "-id")
    )


def public_rooms(search: str) -> QuerySet[Room]:
    """Public rooms anyone can find, newest first."""
    rooms = Room.objects.filter(visibility=Room.Visibility.PUBLIC, deleted_at__isnull=True)
    search_text = search.strip()
    if search_text:
        rooms = rooms.filter(Q(name__icontains=search_text))
    return rooms.select_related("coin_design").order_by("-created_at", "-id")


def room_members(room: Room) -> QuerySet[RoomMembership]:
    """Members with roles: owner first, then mods, then members by join time."""
    role_order = Case(
        When(role=Role.OWNER, then=Value(0)),
        When(role=Role.MOD, then=Value(1)),
        default=Value(2),
        output_field=IntegerField(),
    )
    return (
        RoomMembership.objects.filter(room=room)
        .select_related("user", "user__profile_frame")
        .order_by(role_order, "joined_at", "id")
    )


def my_roles_in_rooms(user: User, room_ids: list[int]) -> dict[int, str]:
    """My role in each of these rooms (rooms I'm not in are left out)."""
    memberships = RoomMembership.objects.filter(user=user, room_id__in=room_ids)
    return {room_id: role for room_id, role in memberships.values_list("room_id", "role")}

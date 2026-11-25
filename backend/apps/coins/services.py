"""
Room coins (BACKEND.md section 7). Only the room owner saves one. How a design is checked, shown
and reviewed is the same for every pixel design: cosmetics/services.py.
"""

from typing import Any

from django.db import transaction
from django.db.models import QuerySet

from apps.accounts.models import User
from apps.ai.models import AIUsage
from apps.coins.models import CoinDesign
from apps.cosmetics import services as cosmetics_services
from apps.cosmetics.errors import DesignNotFoundError
from apps.realtime import broadcast
from apps.rooms.errors import RoomNotFoundError
from apps.rooms.models import Room
from apps.rooms.permissions import Role, require_room_role

# --- Reading ----------------------------------------------------------------


def coin_design_of(room: Room) -> CoinDesign | None:
    """The room's coin design, or None when it uses the default coin."""
    try:
        return room.coin_design
    except CoinDesign.DoesNotExist:
        return None


def visible_coin(room: Room) -> dict[str, Any] | None:
    """What everyone sees: the room's last approved design, or None (the default coin)."""
    return cosmetics_services.visible_design(coin_design_of(room))


def coin_designs_waiting_for_review() -> QuerySet[CoinDesign]:
    """Pending designs of rooms that still exist, oldest first, for the admin queue."""
    return (
        CoinDesign.objects.filter(status=CoinDesign.Status.PENDING_REVIEW, room__deleted_at__isnull=True)
        .select_related("room")
        .order_by("updated_at", "id")
    )


# --- Saving -----------------------------------------------------------------


def save_coin_design(*, user: User, room_id: int, size: int, pixels: list[Any]) -> CoinDesign:
    """Save the room's coin design (owner only), after the checks every pixel design gets."""
    room = Room.objects.filter(pk=room_id, deleted_at__isnull=True).first()
    if room is None:
        raise RoomNotFoundError()
    require_room_role(user, room, Role.OWNER)
    checked_coin = cosmetics_services.check_design(
        user=user, size=size, pixels=pixels, ai_feature=AIUsage.Feature.COIN_CHECK
    )

    with transaction.atomic():
        room = Room.objects.select_for_update().filter(pk=room_id, deleted_at__isnull=True).first()
        if room is None:
            raise RoomNotFoundError()
        require_room_role(user, room, Role.OWNER)

        coin_design, _created = CoinDesign.objects.select_for_update().get_or_create(
            room=room, defaults={"size": checked_coin.size, "pixels": checked_coin.pixels}
        )
        cosmetics_services.save_newest_design(coin_design, checked_coin)
        send_room_updated(coin_design)
    return coin_design


# --- Admin review -----------------------------------------------------------
#
# adminpanel/services.py checks admin rights and writes the audit log.


def approve_coin_design(*, coin_design_id: int, seen_pixels: list[str | None]) -> CoinDesign:
    """Show the room's newest design, if it's the one the admin saw."""
    coin_design = lock_coin_design(coin_design_id)
    cosmetics_services.approve_design(coin_design, seen_pixels=seen_pixels)
    send_room_updated(coin_design)
    return coin_design


def reject_coin_design(*, coin_design_id: int, seen_pixels: list[str | None]) -> CoinDesign:
    """Reject the design the admin saw. The room's later ones wait for an admin."""
    coin_design = lock_coin_design(coin_design_id)
    cosmetics_services.reject_design(coin_design, seen_pixels=seen_pixels)
    send_room_updated(coin_design)
    return coin_design


def lock_coin_design(coin_design_id: int) -> CoinDesign:
    """
    Lock a design for a decision, its room first like save_coin_design does. The audit log row
    points at the room, so locking only the design could deadlock with an owner who is saving.
    """
    room_id = CoinDesign.objects.filter(pk=coin_design_id).values_list("room_id", flat=True).first()
    if room_id is None:
        raise DesignNotFoundError()
    Room.objects.select_for_update().get(pk=room_id)
    return CoinDesign.objects.select_for_update().get(pk=coin_design_id)


def send_room_updated(coin_design: CoinDesign) -> None:
    broadcast.send_room_event_after_commit(
        coin_design.room_id, "room_updated", {"room_id": coin_design.room_id}
    )

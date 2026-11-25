"""Room tests: owned-room limit, joining, leaving, mods and deleting (BACKEND.md section 10)."""

import pytest

from apps.piggybank.models import CoinLedger
from apps.predictions.models import Prediction
from apps.rooms import services as room_services
from apps.rooms.errors import (
    InvalidInviteCodeError,
    InvalidMemberLimitError,
    NotRoomOwnerError,
    OwnerCannotLeaveError,
    RoomFullError,
    RoomNotFoundError,
    TooManyRoomsError,
)
from apps.rooms.models import Room, RoomMembership
from conftest import balance_of, change_settings, make_pick, owner_of, run_at_the_same_time

# --- Creating ---------------------------------------------------------------


def test_fourth_owned_room_is_rejected(make_user, make_room) -> None:
    owner = make_user()
    for room_number in range(3):
        make_room(owner=owner, name=f"Room {room_number}")

    with pytest.raises(TooManyRoomsError):
        make_room(owner=owner, name="One too many")


def test_deleted_rooms_do_not_count_toward_the_owned_room_limit(make_user, make_room) -> None:
    owner = make_user()
    rooms = [make_room(owner=owner, name=f"Room {room_number}") for room_number in range(3)]
    room_services.delete_room_as_owner(user=owner, room_id=rooms[0].pk)

    new_room = make_room(owner=owner, name="Fresh start")

    assert new_room.pk is not None


def test_member_limit_must_fit_the_free_tier(make_user) -> None:
    owner = make_user()

    with pytest.raises(InvalidMemberLimitError):
        room_services.create_room(owner=owner, name="Too big", visibility="private", member_limit=31)
    with pytest.raises(InvalidMemberLimitError):
        room_services.create_room(owner=owner, name="Too small", visibility="private", member_limit=1)


def test_create_room_endpoint_returns_the_invite_code_to_the_owner(make_user, api_client) -> None:
    owner = make_user()

    response = api_client(owner).post(
        "/api/rooms",
        {"name": "  Snack Club  ", "visibility": "private", "member_limit": 10},
        content_type="application/json",
    )

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Snack Club"
    assert body["my_role"] == "owner"
    assert body["member_count"] == 1
    assert body["invite_code"]


# --- Who can see a room -----------------------------------------------------


def test_private_rooms_are_hidden_from_outsiders(make_user, make_room, api_client) -> None:
    outsider = make_user()
    room = make_room()

    response = api_client(outsider).get(f"/api/rooms/{room.pk}")

    assert response.status_code == 404
    assert response.json()["code"] == "room_not_found"


def test_public_rooms_can_be_viewed_but_hide_the_invite_code(make_user, make_room, api_client) -> None:
    outsider = make_user()
    room = make_room(visibility=Room.Visibility.PUBLIC)

    response = api_client(outsider).get(f"/api/rooms/{room.pk}")

    assert response.status_code == 200
    assert response.json()["my_role"] is None
    assert response.json()["invite_code"] is None


def test_members_do_not_see_the_invite_code(make_user, make_room, api_client) -> None:
    member = make_user()
    room = make_room(members=(member,))

    response = api_client(member).get(f"/api/rooms/{room.pk}")

    assert response.json()["invite_code"] is None


# --- Joining ----------------------------------------------------------------


def test_invite_codes_work_in_lower_case_and_with_spaces(make_user, make_room) -> None:
    newcomer = make_user()
    room = make_room()
    messy_code = f"  {room.invite_code.lower()} "

    joined_room = room_services.join_room_by_invite_code(user=newcomer, invite_code=messy_code)

    assert joined_room.pk == room.pk
    assert RoomMembership.objects.filter(room=room, user=newcomer, role="member").exists()


def test_joining_twice_does_not_add_a_second_membership(make_user, make_room) -> None:
    member = make_user()
    room = make_room(members=(member,))

    room_services.join_room_by_invite_code(user=member, invite_code=room.invite_code)

    room.refresh_from_db()
    assert room.member_count == 2
    assert RoomMembership.objects.filter(room=room, user=member).count() == 1


def test_new_invite_code_stops_the_old_one(make_user, make_room) -> None:
    newcomer = make_user()
    room = make_room()
    old_code = room.invite_code

    new_code = room_services.make_new_invite_code(user=owner_of(room), room_id=room.pk)

    assert new_code != old_code
    with pytest.raises(InvalidInviteCodeError):
        room_services.join_room_by_invite_code(user=newcomer, invite_code=old_code)


def test_private_rooms_cannot_be_joined_without_the_code(make_user, make_room) -> None:
    outsider = make_user()
    room = make_room()

    with pytest.raises(RoomNotFoundError):
        room_services.join_public_room(user=outsider, room_id=room.pk)


def test_full_room_rejects_the_next_member(make_user, make_room) -> None:
    first_member, second_member = make_user(), make_user()
    room = make_room(member_limit=2)
    room_services.add_member(user=first_member, room_id=room.pk)

    with pytest.raises(RoomFullError):
        room_services.add_member(user=second_member, room_id=room.pk)


def test_lowering_the_free_limit_keeps_members_but_stops_new_joins(make_user, make_room) -> None:
    members = [make_user() for _ in range(3)]
    room = make_room(members=tuple(members), member_limit=10)
    change_settings(free_room_member_limit=3)

    with pytest.raises(RoomFullError):
        room_services.add_member(user=make_user(), room_id=room.pk)

    room.refresh_from_db()
    assert room.member_count == 4


def test_member_limit_cannot_go_below_the_member_count(make_user, make_room) -> None:
    room = make_room(members=(make_user(), make_user()))

    with pytest.raises(InvalidMemberLimitError):
        room_services.update_room(user=owner_of(room), room_id=room.pk, member_limit=2)


# --- Leaving and mods -------------------------------------------------------


def test_owner_cannot_leave(make_room) -> None:
    room = make_room()

    with pytest.raises(OwnerCannotLeaveError):
        room_services.leave_room(user=owner_of(room), room_id=room.pk)


def test_members_can_leave_and_their_picks_stay(make_user, make_room, make_prediction) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)
    make_pick(member, prediction, answer_index=0, amount=10)

    room_services.leave_room(user=member, room_id=room.pk)

    room.refresh_from_db()
    assert room.member_count == 1
    assert prediction.picks.filter(user=member).exists()


def test_only_the_owner_can_make_mods(make_user, make_room) -> None:
    mod, member = make_user(), make_user()
    room = make_room(members=(member,), mods=(mod,))

    with pytest.raises(NotRoomOwnerError):
        room_services.set_mod(owner=mod, room_id=room.pk, member_user_id=member.pk, make_mod=True)

    membership = room_services.set_mod(
        owner=owner_of(room), room_id=room.pk, member_user_id=member.pk, make_mod=True
    )
    assert membership.role == RoomMembership.Role.MOD


def test_members_endpoint_lists_owner_then_mods_then_members(make_user, make_room, api_client) -> None:
    mod, member = make_user(), make_user()
    room = make_room(members=(member,), mods=(mod,))

    response = api_client(member).get(f"/api/rooms/{room.pk}/members")

    roles = [row["role"] for row in response.json()["items"]]
    assert roles == ["owner", "mod", "member"]


# --- Deleting ---------------------------------------------------------------


def test_deleting_a_room_refunds_its_open_predictions(make_user, make_room, make_prediction) -> None:
    first, second = make_user(), make_user()
    room = make_room(members=(first, second))
    prediction = make_prediction(room=room)
    make_pick(first, prediction, answer_index=0, amount=70)
    make_pick(second, prediction, answer_index=1, amount=30)

    room_services.delete_room_as_owner(user=owner_of(room), room_id=room.pk)

    assert balance_of(first) == 1_000
    assert balance_of(second) == 1_000
    prediction.refresh_from_db()
    assert prediction.status == Prediction.Status.CANCELLED
    assert prediction.cancel_reason == Prediction.CancelReason.ROOM_DELETED
    assert CoinLedger.objects.filter(prediction=prediction, reason="refund").count() == 2


def test_my_rooms_count_the_rooms_i_own_on_every_page(make_user, make_room, api_client) -> None:
    player = make_user()
    make_room(owner=player, name="My first room")
    make_room(owner=player, name="My second room")
    make_room(members=(player,), name="Someone else's room")

    first_page = api_client(player).get("/api/rooms/mine?page=1&page_size=1").json()

    assert len(first_page["items"]) == 1
    assert first_page["count"] == 3
    assert first_page["owned_room_count"] == 2


def test_deleted_rooms_are_gone_for_everyone(make_user, make_room, api_client) -> None:
    member = make_user()
    room = make_room(members=(member,))

    response = api_client(owner_of(room)).delete(f"/api/rooms/{room.pk}")

    assert response.status_code == 200
    assert api_client(member).get(f"/api/rooms/{room.pk}").status_code == 404
    assert api_client(member).get("/api/rooms/mine").json()["count"] == 0


def test_only_the_owner_can_delete_a_room(make_user, make_room) -> None:
    mod = make_user()
    room = make_room(mods=(mod,))

    with pytest.raises(NotRoomOwnerError):
        room_services.delete_room_as_owner(user=mod, room_id=room.pk)


# --- Two requests at the same time (PostgreSQL only) ------------------------


@pytest.mark.postgres
@pytest.mark.django_db(transaction=True)
def test_two_room_creations_at_once_cannot_pass_the_owned_room_limit(make_user, make_room) -> None:
    owner = make_user()
    make_room(owner=owner, name="First")
    make_room(owner=owner, name="Second")

    def create_third_room() -> Room:
        return room_services.create_room(owner=owner, name="Third", visibility="private", member_limit=10)

    results = run_at_the_same_time([create_third_room, create_third_room])

    assert sum(isinstance(result, TooManyRoomsError) for result in results) == 1
    assert RoomMembership.objects.filter(user=owner, role="owner").count() == 3


@pytest.mark.postgres
@pytest.mark.django_db(transaction=True)
def test_two_joins_at_once_cannot_overfill_a_room(make_user, make_room) -> None:
    first, second = make_user(), make_user()
    room = make_room(member_limit=2)

    results = run_at_the_same_time(
        [
            lambda: room_services.add_member(user=first, room_id=room.pk),
            lambda: room_services.add_member(user=second, room_id=room.pk),
        ]
    )

    assert sum(isinstance(result, RoomFullError) for result in results) == 1
    room.refresh_from_db()
    assert room.member_count == 2

"""Room endpoints (BACKEND.md section 4, "Rooms")."""

from typing import Any

from django.http import HttpRequest
from ninja import Query, Router

from apps.adminpanel.permissions import is_admin_session
from apps.common import rate_limits
from apps.common.pagination import Page, PageParams, paginate
from apps.common.schemas import OkResponse
from apps.rooms import services as room_services
from apps.rooms.errors import RoomNotFoundError
from apps.rooms.models import ROOM_NAME_MAX_LENGTH, Room
from apps.rooms.permissions import Role, can_view_room, require_room_role
from apps.rooms.schemas import (
    CreateRoomRequest,
    InviteCodeResponse,
    MemberView,
    MyRoomsPage,
    RoomCard,
    RoomDetail,
    UpdateRoomRequest,
    build_member_view,
    build_room_card,
    build_room_detail,
)
from apps.sitesettings.services import get_system_settings

router = Router(tags=["rooms"])

INVITE_CODE_MAX_LENGTH = 20


def room_detail_response(request: HttpRequest, room: Room) -> dict[str, Any]:
    room.refresh_from_db()
    return build_room_detail(
        room,
        user=request.user,
        viewer_is_admin=is_admin_session(request),
        system_settings=get_system_settings(),
    )


def get_viewable_room(request: HttpRequest, room_id: int) -> Room:
    """A room the current user may see: a member, a public room, or an admin with 2FA."""
    room = room_services.get_room(room_id)
    if not can_view_room(request.user, room, viewer_is_admin=is_admin_session(request)):
        raise RoomNotFoundError()
    return room


@router.get("/rooms/mine", response=MyRoomsPage)
def list_my_rooms(request: HttpRequest, page_params: Query[PageParams]) -> dict[str, Any]:
    """Rooms I own or joined, newest first."""
    memberships = room_services.my_memberships(request.user)
    page = paginate(memberships, page_params)
    system_settings = get_system_settings()
    items = [
        build_room_card(membership.room, my_role=membership.role, system_settings=system_settings)
        for membership in page.items
    ]
    return {
        "items": items,
        "owned_room_count": room_services.count_owned_rooms(request.user),
        **page.info(),
    }


@router.get("/rooms/public", response=Page[RoomCard])
def list_public_rooms(
    request: HttpRequest,
    page_params: Query[PageParams],
    search: str = Query("", max_length=ROOM_NAME_MAX_LENGTH),
) -> dict[str, Any]:
    """Browse public rooms, newest first. Private rooms never show up here."""
    rooms = room_services.public_rooms(search)
    page = paginate(rooms, page_params)
    my_roles = room_services.my_roles_in_rooms(request.user, [room.pk for room in page.items])
    system_settings = get_system_settings()
    items = [
        build_room_card(room, my_role=my_roles.get(room.pk), system_settings=system_settings)
        for room in page.items
    ]
    return {"items": items, **page.info()}


@router.post("/rooms", response=RoomDetail)
def create_room(request: HttpRequest, payload: CreateRoomRequest) -> dict[str, Any]:
    """Create a room. I become its owner."""
    rate_limits.check_rate_limit("create_room", request.user.pk, rate_limits.CREATE_ROOM)
    room = room_services.create_room(
        owner=request.user,
        name=payload.name,
        visibility=payload.visibility,
        member_limit=payload.member_limit,
    )
    return room_detail_response(request, room)


@router.get("/rooms/{int:room_id}", response=RoomDetail)
def get_room(request: HttpRequest, room_id: int) -> dict[str, Any]:
    """Room details, my role, and the invite code for the owner and mods."""
    room = get_viewable_room(request, room_id)
    return room_detail_response(request, room)


@router.patch("/rooms/{int:room_id}", response=RoomDetail)
def update_room(request: HttpRequest, room_id: int, payload: UpdateRoomRequest) -> dict[str, Any]:
    """Edit the name, visibility or member limit (owner)."""
    rate_limits.check_rate_limit("edit_room", request.user.pk, rate_limits.EDIT_ROOM)
    room = room_services.update_room(
        user=request.user,
        room_id=room_id,
        name=payload.name,
        visibility=payload.visibility,
        member_limit=payload.member_limit,
    )
    return room_detail_response(request, room)


@router.delete("/rooms/{int:room_id}", response=OkResponse)
def delete_room(request: HttpRequest, room_id: int) -> dict[str, Any]:
    """Delete the room (owner). Open predictions are cancelled and refunded."""
    room_services.delete_room_as_owner(user=request.user, room_id=room_id)
    return {"ok": True}


@router.get("/rooms/{int:room_id}/members", response=Page[MemberView])
def list_members(request: HttpRequest, room_id: int, page_params: Query[PageParams]) -> dict[str, Any]:
    """Members with their roles: owner first, then mods, then members."""
    room = get_viewable_room(request, room_id)
    page = paginate(room_services.room_members(room), page_params)
    items = [build_member_view(membership) for membership in page.items]
    return {"items": items, **page.info()}


@router.post("/rooms/{int:room_id}/invite-code", response=InviteCodeResponse)
def make_new_invite_code(request: HttpRequest, room_id: int) -> dict[str, Any]:
    """Make a new invite code (owner). The old one stops working."""
    # Check the role before counting, so nobody else can use up the room's limit.
    room = room_services.get_room(room_id)
    require_room_role(request.user, room, Role.OWNER)
    rate_limits.check_rate_limit("new_invite_code", room.pk, rate_limits.NEW_INVITE_CODE_PER_ROOM)
    invite_code = room_services.make_new_invite_code(user=request.user, room_id=room.pk)
    return {"invite_code": invite_code}


@router.post("/rooms/join/{invite_code}", response=RoomDetail)
def join_by_invite_code(request: HttpRequest, invite_code: str) -> dict[str, Any]:
    """Join a room with its invite code. Rate limited to stop code guessing."""
    rate_limits.check_rate_limit("join_by_invite_code", request.user.pk, rate_limits.JOIN_BY_INVITE_CODE)
    room = room_services.join_room_by_invite_code(
        user=request.user, invite_code=invite_code[:INVITE_CODE_MAX_LENGTH]
    )
    return room_detail_response(request, room)


@router.post("/rooms/{int:room_id}/join", response=RoomDetail)
def join_public_room(request: HttpRequest, room_id: int) -> dict[str, Any]:
    """Join a public room."""
    room = room_services.join_public_room(user=request.user, room_id=room_id)
    return room_detail_response(request, room)


@router.post("/rooms/{int:room_id}/leave", response=OkResponse)
def leave_room(request: HttpRequest, room_id: int) -> dict[str, Any]:
    """Leave a room. The owner can't leave (they delete the room instead)."""
    room_services.leave_room(user=request.user, room_id=room_id)
    return {"ok": True}


@router.post("/rooms/{int:room_id}/mods/{int:user_id}", response=MemberView)
def make_mod(request: HttpRequest, room_id: int, user_id: int) -> dict[str, Any]:
    """Make a member a mod (owner)."""
    membership = room_services.set_mod(
        owner=request.user, room_id=room_id, member_user_id=user_id, make_mod=True
    )
    return build_member_view(membership)


@router.delete("/rooms/{int:room_id}/mods/{int:user_id}", response=MemberView)
def remove_mod(request: HttpRequest, room_id: int, user_id: int) -> dict[str, Any]:
    """Make a mod a normal member again (owner)."""
    membership = room_services.set_mod(
        owner=request.user, room_id=room_id, member_user_id=user_id, make_mod=False
    )
    return build_member_view(membership)

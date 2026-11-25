"""Request and response shapes for rooms and members."""

from datetime import datetime
from typing import Any, Literal

from ninja import Field, Schema

from apps.accounts.models import User
from apps.coins import services as coin_services
from apps.common import clock
from apps.common.pagination import Page
from apps.common.schemas import UserSummary, user_summary
from apps.cosmetics.schemas import DesignView, OwnDesignView, build_own_design_view
from apps.frames import services as frame_services
from apps.rooms import services as room_services
from apps.rooms.models import (
    MEMBER_LIMIT_HIGHEST,
    MEMBER_LIMIT_LOWEST,
    ROOM_NAME_MAX_LENGTH,
    Room,
    RoomMembership,
)
from apps.rooms.permissions import ROLE_RANK, Role
from apps.sitesettings.models import SystemSettings

RoomVisibility = Literal["private", "public"]


class CreateRoomRequest(Schema):
    name: str = Field(..., min_length=1, max_length=ROOM_NAME_MAX_LENGTH)
    visibility: RoomVisibility = "private"
    member_limit: int = Field(..., ge=MEMBER_LIMIT_LOWEST, le=MEMBER_LIMIT_HIGHEST)


class UpdateRoomRequest(Schema):
    """Only the fields that are sent are changed."""

    name: str | None = Field(None, min_length=1, max_length=ROOM_NAME_MAX_LENGTH)
    visibility: RoomVisibility | None = None
    member_limit: int | None = Field(None, ge=MEMBER_LIMIT_LOWEST, le=MEMBER_LIMIT_HIGHEST)


class RoomCard(Schema):
    """A room in a list."""

    id: int
    name: str
    visibility: str
    member_count: int
    # The most members the room can have right now (room setting and free tier limit).
    member_limit: int
    my_role: str | None
    coin: DesignView | None
    created_at: datetime


class MyRoomsPage(Page[RoomCard]):
    """One page of my rooms, and how many rooms I own on every page together."""

    owned_room_count: int


class RoomDetail(Schema):
    id: int
    name: str
    visibility: str
    tier: str
    member_count: int
    # The owner's setting, and the limit that applies right now.
    member_limit: int
    effective_member_limit: int
    is_full: bool
    my_role: str | None
    # Only the owner and mods see the invite code (SECURITY.md section 4).
    invite_code: str | None
    coin: DesignView | None
    # Only the owner sees their design's review status.
    my_coin_design: OwnDesignView | None
    # An Oinkcast Admin viewing the room for moderation (read-only).
    viewer_is_admin: bool
    created_at: datetime
    server_time: datetime


class MemberView(Schema):
    user: UserSummary
    # Null for the default frame.
    frame: DesignView | None
    role: str
    joined_at: datetime


class InviteCodeResponse(Schema):
    invite_code: str


def build_room_card(room: Room, *, my_role: str | None, system_settings: SystemSettings) -> dict[str, Any]:
    return {
        "id": room.pk,
        "name": room.name,
        "visibility": room.visibility,
        "member_count": room.member_count,
        "member_limit": room_services.effective_member_limit(room, system_settings),
        "my_role": my_role,
        "coin": coin_services.visible_coin(room),
        "created_at": room.created_at,
    }


def build_room_detail(
    room: Room,
    *,
    user: User,
    viewer_is_admin: bool,
    system_settings: SystemSettings,
) -> dict[str, Any]:
    """Everything the room page shows, for one viewer."""
    membership = RoomMembership.objects.filter(room=room, user=user).first()
    my_role = membership.role if membership is not None else None
    is_owner = my_role == Role.OWNER
    is_mod_or_owner = my_role is not None and ROLE_RANK[my_role] >= ROLE_RANK[Role.MOD]
    effective_limit = room_services.effective_member_limit(room, system_settings)

    my_coin_design = None
    if is_owner:
        coin_design = coin_services.coin_design_of(room)
        if coin_design is not None:
            my_coin_design = build_own_design_view(coin_design)

    return {
        "id": room.pk,
        "name": room.name,
        "visibility": room.visibility,
        "tier": room.tier,
        "member_count": room.member_count,
        "member_limit": room.member_limit,
        "effective_member_limit": effective_limit,
        "is_full": room.member_count >= effective_limit,
        "my_role": my_role,
        "invite_code": room.invite_code if is_mod_or_owner else None,
        "coin": coin_services.visible_coin(room),
        "my_coin_design": my_coin_design,
        "viewer_is_admin": viewer_is_admin and my_role is None,
        "created_at": room.created_at,
        "server_time": clock.now(),
    }


def build_member_view(membership: RoomMembership) -> dict[str, Any]:
    return {
        "user": user_summary(membership.user),
        "frame": frame_services.visible_frame(membership.user),
        "role": membership.role,
        "joined_at": membership.joined_at,
    }

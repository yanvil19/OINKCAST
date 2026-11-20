"""
Room roles: one helper used by every endpoint (SECURITY.md section 4).

Private rooms the user isn't in answer "not found" instead of "forbidden", so
they aren't revealed.
"""

from apps.accounts.models import User
from apps.rooms.errors import NotRoomMemberError, NotRoomModError, NotRoomOwnerError, RoomNotFoundError
from apps.rooms.models import Room, RoomMembership

Role = RoomMembership.Role

ROLE_RANK = {
    Role.MEMBER: 1,
    Role.MOD: 2,
    Role.OWNER: 3,
}


def get_membership(user: User, room: Room) -> RoomMembership | None:
    return RoomMembership.objects.filter(room=room, user=user).first()


def require_room_role(user: User, room: Room, minimum_role: str) -> RoomMembership:
    """
    Make sure `user` has at least `minimum_role` in `room` (member < mod < owner).
    Returns their membership, or raises a clear error.
    """
    if room.is_deleted:
        raise RoomNotFoundError()

    membership = get_membership(user, room)
    if membership is None:
        if room.visibility == Room.Visibility.PRIVATE:
            raise RoomNotFoundError()
        raise NotRoomMemberError()

    if ROLE_RANK[membership.role] < ROLE_RANK[minimum_role]:
        if minimum_role == Role.OWNER:
            raise NotRoomOwnerError()
        raise NotRoomModError()
    return membership


def can_view_room(user: User, room: Room, *, viewer_is_admin: bool = False) -> bool:
    """
    Members see their rooms, everyone sees public rooms, and Oinkcast Admins
    (logged in with 2FA) see any room for moderation.
    """
    if room.is_deleted:
        return False
    if room.visibility == Room.Visibility.PUBLIC or viewer_is_admin:
        return True
    return get_membership(user, room) is not None

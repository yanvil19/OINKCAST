from apps.common.errors import NotFoundError, OinkcastError


class RoomNotFoundError(NotFoundError):
    """Also used for private rooms the user isn't in, so they aren't revealed."""

    code = "room_not_found"
    message = "We couldn't find that room."


class NotRoomMemberError(OinkcastError):
    status_code = 403
    code = "not_room_member"
    message = "Join this room first."


class NotRoomModError(OinkcastError):
    status_code = 403
    code = "not_room_mod"
    message = "Only the room owner or a mod can do that."


class NotRoomOwnerError(OinkcastError):
    status_code = 403
    code = "not_room_owner"
    message = "Only the room owner can do that."


class TooManyRoomsError(OinkcastError):
    status_code = 409
    code = "too_many_rooms"
    message = "You already own the most rooms allowed."


class InvalidMemberLimitError(OinkcastError):
    code = "invalid_member_limit"
    message = "That member limit isn't allowed."


class RoomFullError(OinkcastError):
    status_code = 409
    code = "room_full"
    message = "Room is full 🥺"


class InvalidInviteCodeError(NotFoundError):
    code = "invalid_invite_code"
    message = "That invite code doesn't work. Check it and try again."


class OwnerCannotLeaveError(OinkcastError):
    status_code = 409
    code = "owner_cannot_leave"
    message = "Owners can't leave their own room. You can delete it instead."


class InvalidModChangeError(OinkcastError):
    code = "invalid_mod_change"
    message = "That member's role can't be changed."


class InvalidRoomNameError(OinkcastError):
    code = "invalid_room_name"
    message = "Please give the room a name (up to 40 characters)."

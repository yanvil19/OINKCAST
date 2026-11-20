"""Schemas shared by several apps."""

from typing import Any

from ninja import Schema


class ErrorResponse(Schema):
    """The shape of every error the API returns."""

    code: str
    message: str
    details: dict[str, Any] = {}


class OkResponse(Schema):
    ok: bool = True


class UserSummary(Schema):
    """What other people may see about a user: never emails or balances."""

    id: int
    username: str
    avatar_url: str | None = None


def user_summary(user: Any) -> dict[str, Any]:
    """Build a UserSummary dict from a User."""
    return {"id": user.id, "username": user.username, "avatar_url": user.avatar_url}

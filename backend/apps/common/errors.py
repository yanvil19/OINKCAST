"""
Base errors for Oinkcast.

Services raise clear, specific errors (each app has its own errors.py). The API
turns every OinkcastError into the same JSON shape in one place (config/api.py):

    {"code": "not_enough_coins", "message": "You don't have enough coins.", "details": {...}}

The code is stable, so the frontend can check it. The message is friendly text.
"""

from typing import Any


class OinkcastError(Exception):
    """An expected problem that should be shown to the user, not a crash."""

    status_code: int = 400
    code: str = "bad_request"
    message: str = "Oops! Piggy tripped. Try again?"

    def __init__(self, message: str | None = None, *, details: dict[str, Any] | None = None):
        if message is not None:
            self.message = message
        self.details = details or {}
        super().__init__(self.message)


class NotFoundError(OinkcastError):
    status_code = 404
    code = "not_found"
    message = "We couldn't find that."


class PermissionDeniedError(OinkcastError):
    status_code = 403
    code = "permission_denied"
    message = "You can't do that."


class RateLimitedError(OinkcastError):
    status_code = 429
    code = "rate_limited"
    message = "Slow down a little! Try again in a moment."


class MaintenanceModeError(OinkcastError):
    status_code = 409
    code = "maintenance_mode"
    message = "Piggy is tidying up. This is paused for a little while."


class OnboardingRequiredError(OinkcastError):
    status_code = 403
    code = "onboarding_required"
    message = "Finish the welcome step first."


class ContentFlaggedError(OinkcastError):
    """AI text moderation flagged the text, so it isn't saved (BACKEND.md section 7)."""

    status_code = 400
    code = "content_flagged"
    message = "Piggy thinks this might break the Community Rules. Try rewording it?"

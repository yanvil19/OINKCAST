"""
Who may call an API endpoint.

Every /api/ endpoint needs a logged-in user who finished the welcome step
(`onboarded_user_auth`, the API's default), except a few that only need a
login (`logged_in_user_auth`) or no login at all (`auth=None`).
See BACKEND.md section 4.

Both use Django's session cookie from allauth, and both check the CSRF token
on requests that change data.
"""

from typing import Any

from django.http import HttpRequest
from ninja.security import SessionAuth

from apps.common.errors import OnboardingRequiredError


class LoggedInUserAuth(SessionAuth):
    """Any logged-in user, even before the welcome step."""


class OnboardedUserAuth(SessionAuth):
    """Logged-in users who finished the welcome step (username, age, Terms)."""

    def authenticate(self, request: HttpRequest, key: str | None) -> Any:
        user = super().authenticate(request, key)
        if user is None:
            return None
        if not user.has_finished_welcome_step:
            raise OnboardingRequiredError()
        return user


logged_in_user_auth = LoggedInUserAuth()
onboarded_user_auth = OnboardedUserAuth()

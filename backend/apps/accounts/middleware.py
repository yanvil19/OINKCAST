"""Account middleware: the daily email limit guard and the "last active" time."""

from collections.abc import Callable
from datetime import timedelta

from django.http import HttpRequest, HttpResponse, JsonResponse

from apps.accounts.emails import daily_email_limit_reached
from apps.accounts.models import User
from apps.common import clock

# allauth requests that send an email (BACKEND.md section 11).
EMAIL_SENDING_ALLAUTH_REQUESTS = {
    ("POST", "/_allauth/browser/v1/auth/signup"),
    ("POST", "/_allauth/browser/v1/auth/password/request"),
    ("POST", "/_allauth/browser/v1/auth/email/verify/resend"),
    # Add or change email.
    ("POST", "/_allauth/browser/v1/account/email"),
    # Resend a verification email.
    ("PUT", "/_allauth/browser/v1/account/email"),
    # "Email me a code" to confirm it's you (accounts without a password).
    ("POST", "/_allauth/browser/v1/auth/reauthenticate/code/request"),
    ("POST", "/_allauth/browser/v1/auth/reauthenticate/code/resend"),
}

EMAIL_LIMIT_MESSAGE = "Piggy's mailbag is full for today. Try again tomorrow 🥲"

LAST_ACTIVE_UPDATE_INTERVAL = timedelta(hours=1)


class EmailLimitMiddleware:
    """
    Once the daily email limit is reached, stop the allauth requests that would
    send an email with `503 email_limit_reached`, so the frontend can say so
    instead of pretending an email is on its way.
    """

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]):
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        request_key = (request.method, request.path)
        if request_key in EMAIL_SENDING_ALLAUTH_REQUESTS and daily_email_limit_reached():
            return JsonResponse(
                {
                    "status": 503,
                    "code": "email_limit_reached",
                    "message": EMAIL_LIMIT_MESSAGE,
                    "details": {},
                },
                status=503,
            )
        return self.get_response(request)


class LastActiveMiddleware:
    """Save when a logged-in user was last active, at most once per hour (saves writes)."""

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]):
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        response = self.get_response(request)

        user = getattr(request, "user", None)
        if user is not None and user.is_authenticated:
            update_last_active_at(user)
        return response


def update_last_active_at(user: User) -> None:
    current_time = clock.now()
    last_active_at = user.last_active_at
    if last_active_at is not None and current_time - last_active_at < LAST_ACTIVE_UPDATE_INTERVAL:
        return
    User.objects.filter(pk=user.pk).update(last_active_at=current_time)
    user.last_active_at = current_time

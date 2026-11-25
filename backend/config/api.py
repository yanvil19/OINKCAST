"""
The main Ninja API at /api/ (BACKEND.md section 4). Every app adds its router here.

Endpoints need a logged-in user who finished the welcome step, unless they say
otherwise (`auth=None`, `logged_in_user_auth`, or the admin router's own check).

Every error comes back in one shape, so the frontend can check `code`:
    {"code": "not_enough_coins", "message": "You don't have enough coins.", "details": {}}
"""

import logging
from datetime import datetime
from typing import Any

from django.conf import settings
from django.http import Http404, HttpRequest, HttpResponse
from django.middleware.csrf import get_token
from ninja import NinjaAPI, Schema
from ninja.errors import AuthenticationError, HttpError, ValidationError

from apps.accounts.api import router as accounts_router
from apps.adminpanel.api import router as admin_router
from apps.ai.api import router as ai_router
from apps.ai.services import ai_features_enabled
from apps.coins.api import router as coins_router
from apps.common import clock
from apps.common.auth import onboarded_user_auth
from apps.common.errors import OinkcastError
from apps.cosmetics.api import router as cosmetics_router
from apps.frames.api import router as frames_router
from apps.landing.api import router as landing_router
from apps.minigames.api import router as minigames_router
from apps.moderation.api import router as moderation_router
from apps.piggybank.api import router as piggybank_router
from apps.predictions.api import router as predictions_router
from apps.rooms.api import router as rooms_router
from apps.sitesettings.services import get_system_settings

logger = logging.getLogger(__name__)

api = NinjaAPI(
    title="Oinkcast API",
    version="1",
    auth=onboarded_user_auth,
    # Interactive docs only while developing.
    docs_url="/docs" if settings.DEBUG else None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
    urls_namespace="api",
)

for app_router in (
    accounts_router,
    piggybank_router,
    rooms_router,
    predictions_router,
    minigames_router,
    cosmetics_router,
    coins_router,
    frames_router,
    moderation_router,
    ai_router,
    admin_router,
    landing_router,
):
    api.add_router("", app_router)


# --- Errors -----------------------------------------------------------------


def error_response(
    request: HttpRequest,
    *,
    status: int,
    code: str,
    message: str,
    details: dict[str, Any] | None = None,
) -> HttpResponse:
    body = {"code": code, "message": message, "details": details or {}}
    return api.create_response(request, body, status=status)


@api.exception_handler(OinkcastError)
def handle_oinkcast_error(request: HttpRequest, error: OinkcastError) -> HttpResponse:
    """Expected problems raised by services, with their stable codes."""
    return error_response(
        request,
        status=error.status_code,
        code=error.code,
        message=error.message,
        details=error.details,
    )


@api.exception_handler(ValidationError)
def handle_invalid_input(request: HttpRequest, error: ValidationError) -> HttpResponse:
    """Input that doesn't match the request schema (types, lengths, ranges)."""
    problems = []
    for problem in error.errors:
        location = problem.get("loc", [])
        field_name = str(location[-1]) if location else ""
        problems.append({"field": field_name, "message": str(problem.get("msg", ""))})
    return error_response(
        request,
        status=422,
        code="invalid_input",
        message="Some details don't look right. Please check and try again.",
        details={"problems": problems},
    )


@api.exception_handler(AuthenticationError)
def handle_not_logged_in(request: HttpRequest, error: AuthenticationError) -> HttpResponse:
    return error_response(request, status=401, code="not_logged_in", message="Please log in first.")


@api.exception_handler(Http404)
def handle_not_found(request: HttpRequest, error: Http404) -> HttpResponse:
    return error_response(request, status=404, code="not_found", message="We couldn't find that.")


@api.exception_handler(HttpError)
def handle_http_error(request: HttpRequest, error: HttpError) -> HttpResponse:
    if error.status_code == 403 and "csrf" in str(error).lower():
        return error_response(
            request,
            status=403,
            code="csrf_failed",
            message="Your session needs a refresh. Reload the page and try again.",
        )
    return error_response(
        request,
        status=error.status_code,
        code="request_failed",
        message="Oops! Piggy tripped. Try again?",
    )


@api.exception_handler(Exception)
def handle_unexpected_error(request: HttpRequest, error: Exception) -> HttpResponse:
    """A real bug: log it with the stack trace, and never show details to users."""
    logger.exception("Unexpected error on %s %s", request.method, request.path)
    return error_response(
        request,
        status=500,
        code="server_error",
        message="Oops! Piggy tripped. Try again in a moment?",
    )


# --- Site endpoints ---------------------------------------------------------


class HealthResponse(Schema):
    status: str


class PublicLimits(Schema):
    prediction_timer_min_seconds: int
    prediction_timer_max_seconds: int
    max_owned_rooms: int
    free_room_member_limit: int
    max_coins_per_pick: int
    new_account_max_coins_per_pick: int
    new_account_days: int
    daily_gift_coins: int
    welcome_coins: int
    ai_helper_daily_limit: int


class PublicConfigResponse(Schema):
    registration_open: bool
    maintenance_mode: bool
    maintenance_message: str
    minimum_age: int
    terms_version: str
    ai_features_enabled: bool
    login_providers: list[str]
    support_email: str
    limits: PublicLimits
    server_time: datetime


@api.get("/health", auth=None, response=HealthResponse)
def health(request: HttpRequest) -> dict[str, Any]:
    """Wake-up ping for the free host. No login needed."""
    return {"status": "ok"}


@api.get("/config", auth=None, response=PublicConfigResponse)
def public_config(request: HttpRequest) -> dict[str, Any]:
    """Public settings and the limits forms need. Also sets the CSRF cookie."""
    get_token(request)
    system_settings = get_system_settings()
    configured_providers = [
        provider_id
        for provider_id, provider_settings in settings.SOCIALACCOUNT_PROVIDERS.items()
        if provider_settings.get("APPS")
    ]
    return {
        "registration_open": system_settings.registration_open,
        "maintenance_mode": system_settings.maintenance_mode,
        "maintenance_message": system_settings.maintenance_message,
        "minimum_age": system_settings.minimum_age,
        "terms_version": settings.TERMS_VERSION,
        "ai_features_enabled": ai_features_enabled(),
        "login_providers": sorted(configured_providers),
        "support_email": settings.SUPPORT_EMAIL,
        "limits": {
            "prediction_timer_min_seconds": system_settings.prediction_timer_min_seconds,
            "prediction_timer_max_seconds": system_settings.prediction_timer_max_seconds,
            "max_owned_rooms": system_settings.max_owned_rooms,
            "free_room_member_limit": system_settings.free_room_member_limit,
            "max_coins_per_pick": system_settings.max_coins_per_pick,
            "new_account_max_coins_per_pick": system_settings.new_account_max_coins_per_pick,
            "new_account_days": system_settings.new_account_days,
            "daily_gift_coins": system_settings.daily_gift_coins,
            "welcome_coins": system_settings.welcome_coins,
            "ai_helper_daily_limit": system_settings.ai_helper_daily_limit,
        },
        "server_time": clock.now(),
    }

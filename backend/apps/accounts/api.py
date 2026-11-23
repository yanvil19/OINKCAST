"""
Account endpoints (BACKEND.md section 4, "Accounts").

Login, sign-up, email, password and 2FA screens use django-allauth's headless
API at /_allauth/browser/v1/. These endpoints cover what's Oinkcast-specific.
"""

from typing import Any

from django.contrib.auth import logout
from django.http import HttpRequest
from ninja import Query, Router

from apps.accounts import services as account_services
from apps.accounts.allauth_bridge import has_recent_login
from apps.accounts.me import describe_me
from apps.accounts.schemas import (
    USERNAME_INPUT_MAX_LENGTH,
    ChangeCountryRequest,
    ChangeUsernameRequest,
    DeleteAccountRequest,
    MeResponse,
    OnboardingRequest,
    OnboardingResponse,
    UsernameCheckResponse,
)
from apps.common import rate_limits
from apps.common.auth import logged_in_user_auth
from apps.common.schemas import OkResponse
from apps.minigames.services import play_due_rounds
from apps.predictions.services import refund_overdue_predictions

router = Router(tags=["accounts"])


@router.get("/me", response=MeResponse, auth=logged_in_user_auth)
def get_me(request: HttpRequest) -> dict[str, Any]:
    """The current user. Works before the welcome step, so the app knows to show it."""
    # Minigames with my picks are played, and forgotten predictions with my picks are
    # refunded, when I load /me (BACKEND.md section 5).
    play_due_rounds(user_id=request.user.pk)
    refund_overdue_predictions(user_id=request.user.pk)
    return describe_me(request)


@router.post("/me/onboarding", response=OnboardingResponse, auth=logged_in_user_auth)
def finish_welcome_step(request: HttpRequest, payload: OnboardingRequest) -> dict[str, Any]:
    """Welcome step: username, age confirmation and Terms (gives welcome coins the first time)."""
    rate_limits.check_rate_limit("change_username", request.user.pk, rate_limits.CHANGE_USERNAME_TRIES)
    welcome_coins_given = account_services.complete_welcome_step(
        user=request.user,
        username=payload.username.strip() if payload.username else None,
        age_confirmed=payload.age_confirmed,
        terms_accepted=payload.terms_accepted,
        country=payload.country,
    )
    return {"welcome_coins_given": welcome_coins_given, "me": describe_me(request)}


@router.get("/me/username-check", response=UsernameCheckResponse, auth=logged_in_user_auth)
def check_username(
    request: HttpRequest,
    username: str = Query(..., max_length=USERNAME_INPUT_MAX_LENGTH),
) -> dict[str, Any]:
    """Is this username free and allowed? For the live hint while typing."""
    rate_limits.check_rate_limit("check_username", request.user.pk, rate_limits.CHECK_USERNAME)
    return account_services.check_username(username.strip(), current_user=request.user)


@router.patch("/me/username", response=MeResponse)
def change_username(request: HttpRequest, payload: ChangeUsernameRequest) -> dict[str, Any]:
    """Change my username (once every 30 days)."""
    rate_limits.check_rate_limit("change_username", request.user.pk, rate_limits.CHANGE_USERNAME_TRIES)
    account_services.change_username(user=request.user, new_username=payload.username.strip())
    request.user.refresh_from_db()
    return describe_me(request)


@router.post("/me/presence", response=OkResponse)
def say_i_am_online(request: HttpRequest) -> dict[str, Any]:
    """An open page says the player is here, every 45 seconds: "players online" on the landing page."""
    account_services.update_last_active_at(request.user)
    return {"ok": True}


@router.put("/me/country", response=MeResponse)
def change_country(request: HttpRequest, payload: ChangeCountryRequest) -> dict[str, Any]:
    """Share my country for the landing page's world map, or stop sharing it ("")."""
    account_services.change_country(user=request.user, country=payload.country)
    return describe_me(request)


@router.post("/me/delete", response=OkResponse, auth=logged_in_user_auth)
def delete_my_account(request: HttpRequest, payload: DeleteAccountRequest) -> dict[str, Any]:
    """
    Delete my account: type the username, and log in again first (5 minutes).
    Works before the welcome step too, so someone who won't accept the Terms can leave.
    """
    rate_limits.check_rate_limit("delete_account", request.user.pk, rate_limits.DELETE_ACCOUNT)
    account_services.delete_own_account(
        user=request.user,
        confirm_username=payload.confirm_username,
        has_recent_login=has_recent_login(request),
    )
    logout(request)
    return {"ok": True}

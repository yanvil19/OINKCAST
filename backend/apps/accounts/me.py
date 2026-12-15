"""Everything `GET /me` returns about the current user (BACKEND.md section 4, "Accounts")."""

from typing import Any

from django.http import HttpRequest

from apps.accounts import services as account_services
from apps.accounts.allauth_bridge import has_two_factor, login_providers
from apps.adminpanel.permissions import is_admin_session
from apps.ai import services as ai_services
from apps.common import clock
from apps.cosmetics.schemas import build_own_design_view
from apps.frames import services as frame_services
from apps.piggybank import services as piggybank_services
from apps.predictions.schemas import MAX_SAFE_COIN_AMOUNT
from apps.predictions.services import is_new_account
from apps.sitesettings.services import get_system_settings


def describe_me(request: HttpRequest) -> dict[str, Any]:
    """The current user, welcome-step status, balance, gift status, admin role, 2FA status, server time."""
    user = request.user
    system_settings = get_system_settings()
    piggy_bank = piggybank_services.get_piggy_bank(user)
    gift_status = piggybank_services.get_gift_status(piggy_bank)
    frame = frame_services.frame_of(user)

    return {
        "id": user.pk,
        "username": user.username,
        "email": user.email,
        "avatar_url": user.avatar_url,
        "country": user.country,
        "frame": frame_services.visible_frame(user),
        "my_frame_design": build_own_design_view(frame) if frame is not None else None,
        "onboarding": account_services.onboarding_status(user),
        "balance": piggy_bank.balance,
        "gift_ready": gift_status.is_ready,
        "next_gift_at": gift_status.next_gift_at,
        "daily_gift_coins": system_settings.daily_gift_coins,
        "is_admin": user.is_oinkcast_admin,
        "is_super_admin": user.is_superuser,
        "has_two_factor": has_two_factor(user),
        # An admin who can use the dashboard right now (2FA used in this session).
        "admin_session_ready": is_admin_session(request),
        # Google/Discord-only accounts have no password until they set one.
        "has_password": user.has_usable_password(),
        "login_providers": login_providers(user),
        "username_change_available_at": account_services.username_change_available_at(user),
        "ai_helper_uses_left": ai_services.prediction_helper_uses_left(user),
        # Compatibility with clients that still expect a per-prediction limit.
        "max_coins_per_pick": MAX_SAFE_COIN_AMOUNT,
        "is_new_account": is_new_account(user, system_settings),
        "joined_at": user.date_joined,
        "server_time": clock.now(),
    }

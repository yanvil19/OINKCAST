"""
The few places Oinkcast reads django-allauth's session and 2FA data.

Kept in one file so an allauth upgrade only needs checking here. allauth keeps a
list of "authentication records" in the session: one per login step (password,
Google/Discord, 2FA code) and per re-login, each with a timestamp.
"""

import time

from allauth.account.authentication import get_authentication_records
from allauth.mfa.models import Authenticator
from allauth.mfa.utils import is_mfa_enabled
from allauth.socialaccount.models import SocialAccount
from django.conf import settings
from django.http import HttpRequest

from apps.accounts.models import User


def has_two_factor(user: User) -> bool:
    """True when the user has an authenticator app set up."""
    return is_mfa_enabled(user, [Authenticator.Type.TOTP])


def session_used_two_factor(request: HttpRequest) -> bool:
    """
    True when the user has 2FA set up and this session logged in (or re-logged in)
    with it. Admin endpoints and Django Admin need this (BACKEND.md section 5).
    """
    user = request.user
    if not user.is_authenticated or not has_two_factor(user):
        return False
    records = get_authentication_records(request, user)
    return any(record.get("method") == "mfa" for record in records)


def has_recent_login(request: HttpRequest) -> bool:
    """
    True when this session logged in or re-logged in within the last 5 minutes
    (ACCOUNT_REAUTHENTICATION_TIMEOUT). Needed before deleting an account.

    Email accounts re-enter their password (allauth's reauthenticate endpoint).
    Google and Discord accounts log in with their provider again.
    """
    user = request.user
    if not user.is_authenticated:
        return False
    records = get_authentication_records(request, user)
    if not records:
        return False
    latest_login_time = max(record.get("at", 0) for record in records)
    seconds_since_login = time.time() - latest_login_time
    return seconds_since_login < settings.ACCOUNT_REAUTHENTICATION_TIMEOUT


def login_providers(user: User) -> list[str]:
    """The social login providers connected to this account, e.g. ["google"]."""
    providers = SocialAccount.objects.filter(user=user).values_list("provider", flat=True)
    return sorted(set(providers))

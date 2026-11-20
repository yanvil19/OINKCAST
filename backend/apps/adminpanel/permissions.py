"""
Who may use the Oinkcast Admin dashboard (SECURITY.md sections 4 and 22).

- Non-admins get 404, so the admin area isn't revealed. Refused attempts are logged.
- Admins need 2FA set up AND this session logged in with it, otherwise
  `403 admin_2fa_required`.
- Super-Admin-only endpoints call `require_super_admin()` as well.
"""

import logging
from typing import Any

from django.http import HttpRequest
from ninja.security import SessionAuth

from apps.accounts.allauth_bridge import session_used_two_factor
from apps.accounts.models import User
from apps.adminpanel.errors import AdminTwoFactorRequiredError, SuperAdminRequiredError
from apps.common.errors import NotFoundError, OnboardingRequiredError

logger = logging.getLogger(__name__)


def is_admin_session(request: HttpRequest) -> bool:
    """
    True for an Oinkcast Admin whose session logged in with 2FA. Such admins can
    view any room for moderation (read-only).
    """
    user = request.user
    if not user.is_authenticated or not user.is_oinkcast_admin:
        return False
    return session_used_two_factor(request)


def require_oinkcast_admin(request: HttpRequest) -> User:
    """Oinkcast Admin or Super Admin, logged in with 2FA in this session."""
    user = request.user
    if not user.is_authenticated or not user.is_oinkcast_admin:
        user_id = user.pk if user.is_authenticated else None
        logger.warning("Refused admin access for user %s to %s %s.", user_id, request.method, request.path)
        raise NotFoundError()
    if not user.has_finished_welcome_step:
        raise OnboardingRequiredError()
    if not session_used_two_factor(request):
        raise AdminTwoFactorRequiredError()
    return user


def require_super_admin(request: HttpRequest) -> User:
    user = require_oinkcast_admin(request)
    if not user.is_superuser:
        raise SuperAdminRequiredError()
    return user


class OinkcastAdminAuth(SessionAuth):
    """
    Used for the whole /api/admin/ router, so no admin endpoint can forget the
    check. Also checks the CSRF token on requests that change data.
    """

    def authenticate(self, request: HttpRequest, key: str | None) -> Any:
        return require_oinkcast_admin(request)


oinkcast_admin_auth = OinkcastAdminAuth()

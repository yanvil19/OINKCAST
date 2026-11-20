"""
Django Admin site for the Super Admin only (BACKEND.md section 8).

It has no login form of its own: Django's admin login doesn't know about
allauth 2FA, so it would let a password alone in. The Super Admin logs in on
the frontend (with 2FA) and then opens the secret admin path with that session.
"""

from django.conf import settings
from django.contrib import admin
from django.http import HttpRequest, HttpResponseRedirect

from apps.accounts.allauth_bridge import session_used_two_factor


class OinkcastAdminSite(admin.AdminSite):
    site_header = "Oinkcast backstage 🐷"
    site_title = "Oinkcast backstage"
    index_title = "Super Admin tools"

    def has_permission(self, request: HttpRequest) -> bool:
        """Only active Super Admins whose current session logged in with 2FA."""
        user = request.user
        if not user.is_active or not user.is_superuser:
            return False
        return session_used_two_factor(request)

    def login(self, request: HttpRequest, extra_context: dict | None = None) -> HttpResponseRedirect:
        """Send everyone to the frontend login instead of showing Django's login form."""
        return HttpResponseRedirect(f"{settings.FRONTEND_URL}/login")

"""Account signals."""

from typing import Any

from allauth.socialaccount.models import SocialAccount
from django.contrib.auth.signals import user_logged_in
from django.db.models.signals import pre_save
from django.dispatch import receiver
from django.http import HttpRequest

from apps.accounts.models import User

# Admins get a shorter session (SECURITY.md section 22, "Session safety").
ADMIN_SESSION_SECONDS = 12 * 60 * 60


@receiver(user_logged_in)
def shorten_admin_sessions(sender: type, request: HttpRequest | None, user: User, **kwargs: Any) -> None:
    """Admin sessions end 12 hours after login instead of Django's default two weeks."""
    if request is None or not hasattr(request, "session"):
        return
    if user.is_oinkcast_admin:
        request.session.set_expiry(ADMIN_SESSION_SECONDS)


@receiver(pre_save, sender=SocialAccount)
def keep_only_the_login_id(sender: type, instance: SocialAccount, **kwargs: Any) -> None:
    """
    Google and Discord send a whole profile (real name, email, language...), and allauth
    saves it in `extra_data` on every login. Oinkcast only keeps the account ID (the `uid`
    column), so the profile is dropped before saving (SECURITY.md section 16). The avatar
    was already copied to the user by OinkcastSocialAccountAdapter.populate_user.
    """
    instance.extra_data = {}

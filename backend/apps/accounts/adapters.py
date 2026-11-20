"""
django-allauth adapters: the hooks where Oinkcast changes allauth's default behavior.

- Sign-up can be closed by an admin (`registration_open`).
- New accounts get a random placeholder username like `piggy_k3m9qa`, never one
  made from the email address. The real username is picked in the welcome step.
- Every email goes through the daily limit guard and the email log.
- A Google or Discord login whose email already has an account is only connected
  when the provider verified the email AND the existing account's email is
  verified. Otherwise it's refused (BACKEND.md section 5, "Accounts").
"""

from typing import Any

from allauth.account.adapter import DefaultAccountAdapter
from allauth.account.models import EmailAddress
from allauth.socialaccount.adapter import DefaultSocialAccountAdapter
from allauth.socialaccount.models import SocialLogin
from django.core.exceptions import ValidationError
from django.http import HttpRequest

from apps.accounts.emails import email_links, email_type_for_template, send_email_within_daily_limit
from apps.accounts.models import User
from apps.accounts.services import generate_placeholder_username
from apps.sitesettings.services import get_system_settings

EMAIL_IN_USE_ERROR_CODE = "email_in_use"
EMAIL_IN_USE_MESSAGE = "This email already has an Oinkcast account. Log in with your email and password."


class OinkcastAccountAdapter(DefaultAccountAdapter):
    def is_open_for_signup(self, request: HttpRequest) -> bool:
        return get_system_settings().registration_open

    def populate_username(self, request: HttpRequest, user: User) -> None:
        """Always start with a random placeholder (also for Google and Discord accounts)."""
        user.username = generate_placeholder_username()

    def send_mail(self, template_prefix: str, email: str, context: dict[str, Any]) -> None:
        """Send allauth's emails through the daily limit guard (BACKEND.md section 11)."""
        user = context.get("user")
        if not isinstance(user, User):
            user = None
        email_type = email_type_for_template(template_prefix, email, user)
        email_context = {**email_links(), **context}

        def send() -> None:
            super(OinkcastAccountAdapter, self).send_mail(template_prefix, email, email_context)

        send_email_within_daily_limit(email_type=email_type, user=user, send=send)

    def send_notification_mail(
        self,
        template_prefix: str,
        user: User,
        context: dict[str, Any] | None = None,
        email: str | None = None,
    ) -> None:
        # Pass the user along so the email log knows whose notice it was.
        context_with_user = {**(context or {}), "user": user}
        super().send_notification_mail(template_prefix, user, context_with_user, email)


class OinkcastSocialAccountAdapter(DefaultSocialAccountAdapter):
    def is_open_for_signup(self, request: HttpRequest, sociallogin: SocialLogin) -> bool:
        return get_system_settings().registration_open

    def authenticate_by_email(self, sociallogin: SocialLogin) -> tuple[User, str] | None:
        """
        Connect a Google/Discord login to an existing account only when both the
        provider and the existing account say the email is verified.
        """
        provider_verified_emails = [
            address.email for address in sociallogin.email_addresses if address.verified
        ]
        for email in provider_verified_emails:
            local_address = (
                EmailAddress.objects.filter(email__iexact=email, verified=True).select_related("user").first()
            )
            if local_address is not None and local_address.user.is_active:
                return local_address.user, email
        return None

    def pre_social_login(self, request: HttpRequest, sociallogin: SocialLogin) -> None:
        """
        Refuse a new Google/Discord account whose email already belongs to an
        account it wasn't connected to (see authenticate_by_email above). This
        stops someone from registering a victim's email first and taking over the
        account when the victim later logs in with Google.
        """
        if sociallogin.is_existing:
            return

        for address in sociallogin.email_addresses:
            if email_belongs_to_an_account(address.email):
                # allauth headless turns this into a redirect to the frontend
                # with ?error=email_in_use.
                raise ValidationError(EMAIL_IN_USE_MESSAGE, code=EMAIL_IN_USE_ERROR_CODE)

    def populate_user(self, request: HttpRequest, sociallogin: SocialLogin, data: dict) -> User:
        """Keep only what Oinkcast needs: email and avatar. No real names."""
        user = super().populate_user(request, sociallogin, data)
        user.first_name = ""
        user.last_name = ""
        user.avatar_url = sociallogin.account.get_avatar_url() or None
        return user


def email_belongs_to_an_account(email: str) -> bool:
    if not email:
        return False
    address_exists = EmailAddress.objects.filter(email__iexact=email).exists()
    user_exists = User.objects.filter(email__iexact=email).exists()
    return address_exists or user_exists

"""
django-allauth adapters: the hooks where Oinkcast changes allauth's default behavior.

- Sign-up can be closed by an admin (`registration_open`).
- Email sign-ups choose a username and confirm the age and Terms requirements.
- Every email goes through the daily limit guard and the email log.
- A Google or Discord login whose email already has an account is only connected
  when the provider verified the email AND the existing account's email is
  verified. Otherwise it's refused (BACKEND.md section 5, "Accounts").
"""

from http import HTTPStatus
from typing import Any

from allauth.account.adapter import DefaultAccountAdapter
from allauth.account.models import EmailAddress
from allauth.core.exceptions import ImmediateHttpResponse
from allauth.socialaccount.adapter import DefaultSocialAccountAdapter
from allauth.socialaccount.models import SocialLogin
from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.forms import BaseForm
from django.http import HttpRequest, JsonResponse

from apps.accounts.emails import email_links, email_type_for_template, send_email_within_daily_limit
from apps.accounts.errors import InvalidUsernameError, ReservedUsernameError, UsernameTakenError
from apps.accounts.models import User
from apps.accounts.services import ensure_username_allowed, generate_placeholder_username, is_username_taken
from apps.common import clock
from apps.sitesettings.services import get_system_settings

EMAIL_IN_USE_ERROR_CODE = "email_in_use"
EMAIL_IN_USE_MESSAGE = "This email already has an Oinkcast account. Log in with your email and password."


class OinkcastAccountAdapter(DefaultAccountAdapter):
    def is_open_for_signup(self, request: HttpRequest) -> bool:
        return get_system_settings().registration_open

    def populate_username(self, request: HttpRequest, user: User) -> None:
        """Generate a placeholder for accounts that do not have a username yet."""
        user.username = generate_placeholder_username()

    def save_user(self, request: HttpRequest, user: User, form: BaseForm, commit: bool = True) -> User:
        """Save the registration details together with the new account."""
        user = super().save_user(request, user, form, commit=False)
        chosen_username = form.cleaned_data.get("username")
        if chosen_username:
            user.username = chosen_username
        user.country = form.cleaned_data["country"]
        current_time = clock.now()
        user.age_confirmed_at = current_time
        user.terms_accepted_at = current_time
        user.terms_version = settings.TERMS_VERSION
        user.signup_review_pending = True
        if commit:
            save_new_account(user)
        return user

    def clean_username(self, username: str, shallow: bool = False) -> str:
        """
        The sign-up form's username follows the welcome step's rules (BACKEND.md section 5).
        The AI check comes later, in the welcome step: nobody sees the name before that.
        `shallow` is for allauth's own unique-name maker, which Oinkcast doesn't use.
        """
        try:
            ensure_username_allowed(username)
        except (InvalidUsernameError, ReservedUsernameError, UsernameTakenError) as error:
            raise ValidationError(error.message, code=error.code) from error
        return username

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


def save_new_account(user: User) -> None:
    """
    Save a new account from the sign-up form. The form already checked that the username is free,
    but two people can sign up with the same name at the same moment. The database's unique check
    then refuses the second one, and that player gets the form's usual "taken" answer, not a crash.
    """
    try:
        with transaction.atomic():
            user.save()
    except IntegrityError as error:
        if not is_username_taken(user.username):
            # Another database rule failed (like the same email at the same moment): a real error.
            raise
        # allauth's AccountMiddleware sends this response back as the sign-up's answer.
        raise ImmediateHttpResponse(username_taken_response()) from error


def username_taken_response() -> JsonResponse:
    """A "taken" error in allauth's shape for form errors, so the sign-up form shows it like the others."""
    taken_error = UsernameTakenError()
    bad_request = HTTPStatus.BAD_REQUEST.value
    username_error = {"message": taken_error.message, "code": taken_error.code, "param": "username"}
    return JsonResponse({"status": bad_request, "errors": [username_error]}, status=bad_request)


def email_belongs_to_an_account(email: str) -> bool:
    if not email:
        return False
    address_exists = EmailAddress.objects.filter(email__iexact=email).exists()
    user_exists = User.objects.filter(email__iexact=email).exists()
    return address_exists or user_exists

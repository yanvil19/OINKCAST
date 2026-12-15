"""
Accounts: the custom user model and the email log (DATABASE.md sections 2 and 9).

Users are never hard-deleted. Deleting an account anonymizes the row, so coin
history and the audit log still add up (BACKEND.md section 5, "Accounts").
"""

from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower


class User(AbstractUser):
    """
    An Oinkcast account. `is_staff` = Oinkcast Admin, `is_superuser` = Super Admin.

    Social logins, email addresses and 2FA authenticators live in allauth's own tables.
    """

    avatar_url = models.URLField(max_length=500, null=True, blank=True)
    is_banned = models.BooleanField(default=False)
    banned_reason = models.TextField(null=True, blank=True)
    # Updated at most once a minute: for active-user metrics, and who is online right now on the
    # landing page (services.count_online_players). Indexed, because both filter by it.
    last_active_at = models.DateTimeField(null=True, blank=True, db_index=True)
    # Optional, chosen by the player (FRONTEND.md section 5): only lights up a pixel of this
    # country on the landing page's world map while they're online. An ISO code like "PH"
    # from countries.py, or "" when they don't share one. Never guessed from the IP address.
    country = models.CharField(max_length=2, blank=True, default="")
    # Only the confirmation and acceptance timestamps are stored.
    age_confirmed_at = models.DateTimeField(null=True, blank=True)
    terms_accepted_at = models.DateTimeField(null=True, blank=True)
    terms_version = models.CharField(max_length=40, blank=True, default="")
    signup_review_pending = models.BooleanField(default=False)
    # For the 30-day username change limit. Empty means a change is allowed now.
    username_changed_at = models.DateTimeField(null=True, blank=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(Lower("username"), name="user_username_unique_ignoring_case"),
            models.UniqueConstraint(
                Lower("email"),
                condition=~Q(email=""),
                name="user_email_unique_ignoring_case",
            ),
        ]

    @property
    def needs_profile_setup(self) -> bool:
        return self.age_confirmed_at is None or self.signup_review_pending

    @property
    def has_finished_welcome_step(self) -> bool:
        return not self.needs_profile_setup and self.terms_version == settings.TERMS_VERSION

    @property
    def is_oinkcast_admin(self) -> bool:
        """Oinkcast Admins and the Super Admin."""
        return self.is_staff or self.is_superuser

    @property
    def is_deleted(self) -> bool:
        return self.deleted_at is not None


class EmailLog(models.Model):
    """
    One row per email Oinkcast tried to send, for the daily Brevo limit and admin
    metrics. Never stores the email's content or address.
    """

    class EmailType(models.TextChoices):
        VERIFY_EMAIL = "verify_email"
        PASSWORD_RESET = "password_reset"
        PASSWORD_CHANGED = "password_changed"
        EMAIL_CHANGE_CONFIRM = "email_change_confirm"
        EMAIL_CHANGED_NOTICE = "email_changed_notice"
        # Other allauth notices, e.g. "an account already exists", 2FA turned on.
        OTHER = "other"

    class Status(models.TextChoices):
        SENT = "sent"
        FAILED = "failed"
        SKIPPED_LIMIT = "skipped_limit"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="email_logs",
    )
    email_type = models.CharField(max_length=30, choices=EmailType.choices)
    status = models.CharField(max_length=20, choices=Status.choices)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    def __str__(self) -> str:
        return f"{self.email_type} ({self.status}) at {self.created_at:%Y-%m-%d %H:%M}"

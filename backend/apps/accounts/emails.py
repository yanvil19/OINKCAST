"""
Sending emails within Brevo's daily limit (BACKEND.md section 11).

Every email goes through `send_email_within_daily_limit()`, which:
- counts the emails sent in the last 24 hours and stops at BREVO_DAILY_LIMIT
- writes an EmailLog row (type, status, time) for every attempt

allauth's emails reach it through the account adapter (adapters.py).
"""

import logging
from collections.abc import Callable
from datetime import timedelta

from django.conf import settings

from apps.accounts.models import EmailLog, User
from apps.common import clock

logger = logging.getLogger(__name__)

EMAIL_LIMIT_WINDOW = timedelta(hours=24)

# allauth template prefix → our email type. Anything else is "other".
EMAIL_TYPE_BY_TEMPLATE = {
    "account/email/email_confirmation_signup": EmailLog.EmailType.VERIFY_EMAIL,
    "account/email/password_reset_key": EmailLog.EmailType.PASSWORD_RESET,
    "account/email/password_changed": EmailLog.EmailType.PASSWORD_CHANGED,
    "account/email/password_set": EmailLog.EmailType.PASSWORD_CHANGED,
    "account/email/password_reset": EmailLog.EmailType.PASSWORD_CHANGED,
    "account/email/email_changed": EmailLog.EmailType.EMAIL_CHANGED_NOTICE,
}


def email_type_for_template(template_prefix: str, recipient_email: str, user: User | None) -> str:
    """Which EmailLog type an allauth email is."""
    if template_prefix == "account/email/email_confirmation":
        # Sent when resending a verification link, and to the new address when
        # someone changes their email. A different address means a change.
        is_new_address = user is not None and user.email.lower() != recipient_email.lower()
        if is_new_address:
            return EmailLog.EmailType.EMAIL_CHANGE_CONFIRM
        return EmailLog.EmailType.VERIFY_EMAIL
    return EMAIL_TYPE_BY_TEMPLATE.get(template_prefix, EmailLog.EmailType.OTHER)


def email_links() -> dict[str, str]:
    """Links every Oinkcast email template can use (templates/account/email/)."""
    return {
        "frontend_url": settings.FRONTEND_URL,
        # Served by the frontend (frontend/public/email/), so it's on the same domain as the links.
        "logo_url": f"{settings.FRONTEND_URL}/email/piggy-logo.png",
        "forgot_password_url": f"{settings.FRONTEND_URL}/forgot-password",
        "support_email": settings.SUPPORT_EMAIL,
    }


def emails_sent_in_last_24_hours() -> int:
    since = clock.now() - EMAIL_LIMIT_WINDOW
    return EmailLog.objects.filter(status=EmailLog.Status.SENT, created_at__gte=since).count()


def daily_email_limit_reached() -> bool:
    return emails_sent_in_last_24_hours() >= settings.BREVO_DAILY_LIMIT


def send_email_within_daily_limit(
    *,
    email_type: str,
    user: User | None,
    send: Callable[[], None],
) -> bool:
    """
    Call `send()` unless the daily limit is reached. Returns True if the email was sent.

    A failed send is logged (with the error, never the email content) and recorded
    as `failed`, so the account flow can continue and the user can ask again.
    """
    log_user = user if user is not None and user.pk is not None else None

    if daily_email_limit_reached():
        EmailLog.objects.create(user=log_user, email_type=email_type, status=EmailLog.Status.SKIPPED_LIMIT)
        logger.warning("Daily email limit reached, %s email not sent.", email_type)
        return False

    try:
        send()
    except Exception:
        EmailLog.objects.create(user=log_user, email_type=email_type, status=EmailLog.Status.FAILED)
        logger.exception("Sending a %s email failed.", email_type)
        return False

    EmailLog.objects.create(user=log_user, email_type=email_type, status=EmailLog.Status.SENT)
    return True

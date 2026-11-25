"""
Oinkcast Admin actions (BACKEND.md sections 5 and 8, SECURITY.md section 22).

Every write action:
- is done through the normal services (coins through piggybank/services.py)
- writes an AdminAuditLog row in the same transaction
- sends any email only after the transaction commits

Admins can't act on themselves, other admins or the Super Admin. Only the
Super Admin adds or removes admins and changes system settings.
"""

from datetime import timedelta
from typing import Any

from allauth.account.forms import ResetPasswordForm
from allauth.account.models import EmailAddress
from django.db import transaction
from django.db.models import Exists, OuterRef, Q, QuerySet
from django.http import HttpRequest

from apps.accounts import services as account_services
from apps.accounts.models import User
from apps.adminpanel.errors import (
    AccountDeletedError,
    AlreadyAdminError,
    AlreadyBannedError,
    CannotActOnAdminError,
    CoinAdjustmentTooBigError,
    EmailAlreadyVerifiedError,
    NoEmailError,
    NotAnAdminError,
    NotBannedError,
    ReasonRequiredError,
    UserNotFoundError,
)
from apps.adminpanel.models import AdminAuditLog
from apps.coins import services as coin_services
from apps.common import clock
from apps.frames import services as frame_services
from apps.moderation import services as moderation_services
from apps.piggybank import services as piggybank_services
from apps.predictions import services as prediction_services
from apps.realtime import broadcast
from apps.rooms import services as room_services
from apps.rooms.models import Room
from apps.sitesettings.services import get_system_settings, update_system_settings

# Bigger fixes need the Super Admin (BACKEND.md section 5, "Oinkcast Admin").
ADMIN_COIN_ADJUSTMENT_LIMIT = 10_000
REASON_MAX_LENGTH = 500

Action = AdminAuditLog.Action


# --- Shared helpers ---------------------------------------------------------


def write_audit_log(
    *,
    admin: User,
    action: str,
    reason: str = "",
    target_user: User | None = None,
    target_room: Room | None = None,
    target_prediction_id: int | None = None,
    details: dict[str, Any] | None = None,
) -> AdminAuditLog:
    """Write one audit row. Call it inside the same transaction as the action."""
    return AdminAuditLog.objects.create(
        admin=admin,
        action=action,
        reason=reason,
        target_user=target_user,
        target_room=target_room,
        target_prediction_id=target_prediction_id,
        details=details or {},
    )


def clean_reason(reason: str) -> str:
    """Bans, coin adjustments, deletions and other moderation need a written reason."""
    cleaned_reason = reason.strip()
    if not cleaned_reason:
        raise ReasonRequiredError()
    return cleaned_reason[:REASON_MAX_LENGTH]


def get_user_or_404(user_id: int) -> User:
    user = User.objects.filter(pk=user_id).first()
    if user is None:
        raise UserNotFoundError()
    return user


def lock_user_or_404(user_id: int) -> User:
    user = User.objects.select_for_update().filter(pk=user_id).first()
    if user is None:
        raise UserNotFoundError()
    return user


def ensure_can_act_on_user(admin: User, target: User) -> None:
    """Nobody acts on themselves, other admins or the Super Admin (SECURITY.md section 22)."""
    if target.pk == admin.pk or target.is_oinkcast_admin:
        raise CannotActOnAdminError()
    if target.is_deleted:
        raise AccountDeletedError()


# --- Users ------------------------------------------------------------------

USER_FILTER_BANNED = "banned"
USER_FILTER_UNVERIFIED = "unverified"
USER_FILTER_NEW = "new"
USER_FILTER_DELETED = "deleted"


def search_users(*, search: str, user_filter: str | None) -> QuerySet[User]:
    """Find users by username, email or id. Deleted accounts only show with the `deleted` filter."""
    users = User.objects.select_related("piggy_bank")

    if user_filter == USER_FILTER_DELETED:
        users = users.filter(deleted_at__isnull=False)
    else:
        users = users.filter(deleted_at__isnull=True)

    if user_filter == USER_FILTER_BANNED:
        users = users.filter(is_banned=True)
    elif user_filter == USER_FILTER_UNVERIFIED:
        has_verified_email = EmailAddress.objects.filter(user=OuterRef("pk"), verified=True)
        users = users.filter(~Exists(has_verified_email))
    elif user_filter == USER_FILTER_NEW:
        new_account_days = get_system_settings().new_account_days
        users = users.filter(date_joined__gte=clock.now() - timedelta(days=new_account_days))

    search_text = search.strip()
    if search_text:
        matches = Q(username__icontains=search_text) | Q(email__icontains=search_text)
        if search_text.isdigit():
            matches |= Q(pk=int(search_text))
        users = users.filter(matches)

    return users.order_by("-date_joined", "-id")


def ban_user(*, admin: User, user_id: int, reason: str) -> User:
    """Ban: `is_active` off ends every session and WebSocket right away."""
    reason = clean_reason(reason)
    with transaction.atomic():
        target = lock_user_or_404(user_id)
        ensure_can_act_on_user(admin, target)
        if target.is_banned:
            raise AlreadyBannedError()

        target.is_banned = True
        target.banned_reason = reason
        target.is_active = False
        target.save(update_fields=["is_banned", "banned_reason", "is_active"])
        write_audit_log(admin=admin, action=Action.BAN_USER, reason=reason, target_user=target)
        broadcast.disconnect_user_after_commit(target.pk)
    return target


def unban_user(*, admin: User, user_id: int, reason: str) -> User:
    reason = clean_reason(reason)
    with transaction.atomic():
        target = lock_user_or_404(user_id)
        ensure_can_act_on_user(admin, target)
        if not target.is_banned:
            raise NotBannedError()

        target.is_banned = False
        target.banned_reason = None
        target.is_active = True
        target.save(update_fields=["is_banned", "banned_reason", "is_active"])
        write_audit_log(admin=admin, action=Action.UNBAN_USER, reason=reason, target_user=target)
    return target


def adjust_coins(*, admin: User, user_id: int, amount: int, reason: str) -> dict[str, int]:
    """
    Fix a coin mistake with a logged `admin_adjust` ledger entry. Never prizes.
    Returns the balance before and after.
    """
    reason = clean_reason(reason)
    if not admin.is_superuser and abs(amount) > ADMIN_COIN_ADJUSTMENT_LIMIT:
        raise CoinAdjustmentTooBigError()

    target = get_user_or_404(user_id)
    ensure_can_act_on_user(admin, target)

    with transaction.atomic():
        ledger_entry = piggybank_services.adjust_coins_for_admin(
            user=target, amount=amount, admin=admin, note=reason
        )
        balance_after = ledger_entry.balance_after
        balance_before = balance_after - amount
        write_audit_log(
            admin=admin,
            action=Action.ADJUST_COINS,
            reason=reason,
            target_user=target,
            details={"amount": amount, "balance_before": balance_before, "balance_after": balance_after},
        )
    return {"balance_before": balance_before, "balance_after": balance_after}


def reset_username(*, admin: User, user_id: int, reason: str) -> User:
    """Replace an offensive username with a placeholder. The user may pick a new one right away."""
    reason = clean_reason(reason)
    with transaction.atomic():
        target = lock_user_or_404(user_id)
        ensure_can_act_on_user(admin, target)

        target.username = account_services.generate_placeholder_username()
        target.username_changed_at = None
        target.save(update_fields=["username", "username_changed_at"])
        write_audit_log(admin=admin, action=Action.RESET_USERNAME, reason=reason, target_user=target)
    return target


def delete_user(*, admin: User, user_id: int, reason: str) -> None:
    """Delete an account (personal data removed, rooms deleted with refunds)."""
    reason = clean_reason(reason)
    target = get_user_or_404(user_id)
    ensure_can_act_on_user(admin, target)

    def log_deletion(deleted_user: User) -> None:
        write_audit_log(admin=admin, action=Action.DELETE_USER, reason=reason, target_user=deleted_user)

    account_services.delete_account(user=target, deleted_by=admin, write_audit_log=log_deletion)


def resend_verification_email(*, admin: User, user_id: int, request: HttpRequest) -> None:
    """Send the verification email again (after the audit row is saved)."""
    target = get_user_or_404(user_id)
    if target.is_deleted:
        raise AccountDeletedError()
    if not target.email:
        raise NoEmailError()

    email_address = EmailAddress.objects.filter(user=target, email__iexact=target.email).first()
    if email_address is None:
        email_address = EmailAddress.objects.create(
            user=target, email=target.email, primary=True, verified=False
        )
    if email_address.verified:
        raise EmailAlreadyVerifiedError()

    with transaction.atomic():
        write_audit_log(admin=admin, action=Action.RESEND_VERIFICATION, target_user=target)
        # Emails go out after the transaction (never while holding locks).
        transaction.on_commit(lambda: email_address.send_confirmation(request))


def send_password_reset_email(*, admin: User, user_id: int, request: HttpRequest) -> None:
    """Send a password reset email through allauth's normal reset flow."""
    target = get_user_or_404(user_id)
    if target.is_deleted:
        raise AccountDeletedError()
    if not target.email:
        raise NoEmailError()

    def send_reset_email() -> None:
        reset_form = ResetPasswordForm(data={"email": target.email})
        if reset_form.is_valid():
            reset_form.save(request)

    with transaction.atomic():
        write_audit_log(admin=admin, action=Action.SEND_PASSWORD_RESET, target_user=target)
        transaction.on_commit(send_reset_email)


# --- Admins (Super Admin only) ----------------------------------------------


def list_admins() -> QuerySet[User]:
    return User.objects.filter(Q(is_staff=True) | Q(is_superuser=True), deleted_at__isnull=True).order_by(
        "id"
    )


def add_admin(*, super_admin: User, user_id: int) -> User:
    """Make someone an Oinkcast Admin. They need 2FA before they can use the dashboard."""
    with transaction.atomic():
        target = lock_user_or_404(user_id)
        if target.is_deleted or target.is_banned:
            raise CannotActOnAdminError("Deleted or banned accounts can't be admins.")
        if target.is_oinkcast_admin:
            raise AlreadyAdminError()

        target.is_staff = True
        target.save(update_fields=["is_staff"])
        write_audit_log(admin=super_admin, action=Action.ADD_ADMIN, target_user=target)
    return target


def remove_admin(*, super_admin: User, user_id: int) -> User:
    with transaction.atomic():
        target = lock_user_or_404(user_id)
        if target.is_superuser:
            raise CannotActOnAdminError("The Super Admin can't be removed here.")
        if not target.is_staff:
            raise NotAnAdminError()

        target.is_staff = False
        target.save(update_fields=["is_staff"])
        write_audit_log(admin=super_admin, action=Action.REMOVE_ADMIN, target_user=target)
    return target


# --- Moderation queues ------------------------------------------------------


def resolve_report(*, admin: User, report_id: int, new_status: str) -> None:
    with transaction.atomic():
        report = moderation_services.mark_report_reviewed(
            report_id=report_id, admin=admin, new_status=new_status
        )
        write_audit_log(
            admin=admin,
            action=Action.RESOLVE_REPORT,
            target_room=report.room,
            target_user=report.reported_user,
            details={"report_id": report.pk, "status": new_status},
        )


def resolve_flagged_content(*, admin: User, item_id: int, new_status: str) -> None:
    with transaction.atomic():
        item = moderation_services.mark_flagged_content_reviewed(
            item_id=item_id, admin=admin, new_status=new_status
        )
        write_audit_log(
            admin=admin,
            action=Action.RESOLVE_FLAGGED_CONTENT,
            target_user=item.author,
            target_room=item.room,
            target_prediction_id=item.prediction_id,
            details={"flagged_content_id": item.pk, "kind": item.kind, "status": new_status},
        )


def review_coin_design(
    *, admin: User, coin_design_id: int, seen_pixels: list[str | None], approve: bool
) -> None:
    """Approve or reject the design the admin was looking at (`seen_pixels`)."""
    with transaction.atomic():
        if approve:
            coin_design = coin_services.approve_coin_design(
                coin_design_id=coin_design_id, seen_pixels=seen_pixels
            )
        else:
            coin_design = coin_services.reject_coin_design(
                coin_design_id=coin_design_id, seen_pixels=seen_pixels
            )
        write_audit_log(
            admin=admin,
            action=Action.APPROVE_COIN if approve else Action.REJECT_COIN,
            target_room=coin_design.room,
            details={"coin_design_id": coin_design.pk},
        )


def review_frame(*, admin: User, frame_id: int, seen_pixels: list[str | None], approve: bool) -> None:
    """Approve or reject the frame the admin was looking at (`seen_pixels`)."""
    with transaction.atomic():
        if approve:
            frame = frame_services.approve_frame(frame_id=frame_id, seen_pixels=seen_pixels)
        else:
            frame = frame_services.reject_frame(frame_id=frame_id, seen_pixels=seen_pixels)
        write_audit_log(
            admin=admin,
            action=Action.APPROVE_FRAME if approve else Action.REJECT_FRAME,
            target_user=frame.user,
            details={"frame_id": frame.pk},
        )


# --- Rooms and predictions --------------------------------------------------


def delete_room(*, admin: User, room_id: int, reason: str) -> None:
    """Delete a room for moderation. Open predictions are cancelled and refunded."""
    reason = clean_reason(reason)
    room = room_services.get_room(room_id)
    with transaction.atomic():
        room_services.close_room(room_id=room.pk, closed_by=admin)
        write_audit_log(admin=admin, action=Action.DELETE_ROOM, reason=reason, target_room=room)


def cancel_prediction(*, admin: User, prediction_id: int, reason: str) -> None:
    reason = clean_reason(reason)
    with transaction.atomic():
        prediction = prediction_services.cancel_prediction_as_admin(admin=admin, prediction_id=prediction_id)
        write_audit_log(
            admin=admin,
            action=Action.CANCEL_PREDICTION,
            reason=reason,
            target_room=prediction.room,
            target_prediction_id=prediction.pk,
        )


def remove_prediction(*, admin: User, prediction_id: int, reason: str) -> None:
    reason = clean_reason(reason)
    with transaction.atomic():
        prediction = prediction_services.remove_prediction_as_admin(admin=admin, prediction_id=prediction_id)
        write_audit_log(
            admin=admin,
            action=Action.REMOVE_PREDICTION,
            reason=reason,
            target_room=prediction.room,
            target_prediction_id=prediction.pk,
        )


# --- System settings (Super Admin only) -------------------------------------


def change_system_settings(*, super_admin: User, changes: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """
    Save setting changes and log old and new values. Only new actions are affected.
    Only the Super Admin changes settings: they can close sign-ups or pause the
    whole site (SECURITY.md section 4).
    """
    with transaction.atomic():
        changed_values = update_system_settings(changes=changes, updated_by=super_admin)
        if changed_values:
            write_audit_log(admin=super_admin, action=Action.UPDATE_SETTINGS, details=changed_values)
    return changed_values


# --- Audit log --------------------------------------------------------------


def audit_log_entries(
    *,
    admin_id: int | None,
    action: str | None,
    user_id: int | None,
    from_date: Any,
    to_date: Any,
) -> QuerySet[AdminAuditLog]:
    """Admin action history, newest first. Dates are Manila calendar days."""
    entries = AdminAuditLog.objects.select_related("admin", "target_user", "target_room")
    if admin_id is not None:
        entries = entries.filter(admin_id=admin_id)
    if action:
        entries = entries.filter(action=action)
    if user_id is not None:
        entries = entries.filter(target_user_id=user_id)
    if from_date is not None:
        entries = entries.filter(created_at__gte=clock.start_of_manila_day(from_date))
    if to_date is not None:
        entries = entries.filter(created_at__lt=clock.start_of_manila_day(to_date + timedelta(days=1)))
    return entries.order_by("-created_at", "-id")

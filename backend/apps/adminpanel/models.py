"""The admin audit log (DATABASE.md section 10). SystemSettings lives in apps/sitesettings."""

from django.conf import settings
from django.db import models


class AppendOnlyError(Exception):
    """Raised when code tries to change or delete an audit log row."""


class AdminAuditLog(models.Model):
    """One row per admin write action, written in the same transaction as the action."""

    class Action(models.TextChoices):
        BAN_USER = "ban_user"
        UNBAN_USER = "unban_user"
        ADJUST_COINS = "adjust_coins"
        DELETE_USER = "delete_user"
        RESET_USERNAME = "reset_username"
        RESEND_VERIFICATION = "resend_verification"
        SEND_PASSWORD_RESET = "send_password_reset"
        APPROVE_COIN = "approve_coin"
        REJECT_COIN = "reject_coin"
        APPROVE_FRAME = "approve_frame"
        REJECT_FRAME = "reject_frame"
        RESOLVE_REPORT = "resolve_report"
        RESOLVE_FLAGGED_CONTENT = "resolve_flagged_content"
        DELETE_ROOM = "delete_room"
        CANCEL_PREDICTION = "cancel_prediction"
        REMOVE_PREDICTION = "remove_prediction"
        UPDATE_SETTINGS = "update_settings"
        ADD_ADMIN = "add_admin"
        REMOVE_ADMIN = "remove_admin"

    admin = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="admin_actions"
    )
    action = models.CharField(max_length=40, choices=Action.choices)
    target_user = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    target_room = models.ForeignKey(
        "rooms.Room", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    target_prediction = models.ForeignKey(
        "predictions.Prediction", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    # e.g. old and new values, coin amounts. Never passwords or tokens.
    details = models.JSONField(default=dict, blank=True)
    # Required for bans, coin adjustments and deletions.
    reason = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["admin", "created_at"]),
            models.Index(fields=["target_user", "created_at"]),
            models.Index(fields=["action", "created_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.action} by admin {self.admin_id} at {self.created_at:%Y-%m-%d %H:%M}"

    def save(self, *args, **kwargs) -> None:
        if not self._state.adding:
            raise AppendOnlyError("Audit log rows can't be changed.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs) -> None:
        raise AppendOnlyError("Audit log rows can't be deleted.")

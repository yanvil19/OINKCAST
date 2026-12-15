"""
Piggy banks and the coin ledger (DATABASE.md section 3).

Balances only change through piggybank/services.py, and every change writes a
CoinLedger row. The ledger is append-only: never edited or deleted.
"""

from django.conf import settings
from django.db import models
from django.db.models import CheckConstraint, Q


class PiggyBank(models.Model):
    """One per user, used in every room."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="piggy_bank")
    balance = models.BigIntegerField(default=0)
    last_gift_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            CheckConstraint(condition=Q(balance__gte=0), name="piggy_bank_balance_not_negative"),
        ]

    def __str__(self) -> str:
        return f"Piggy bank of user {self.user_id}: {self.balance} coins"


class AppendOnlyError(Exception):
    """Raised when code tries to change or delete a row that must never change."""


class CoinLedger(models.Model):
    """Every coin movement, for history and debugging."""

    class Reason(models.TextChoices):
        WELCOME = "welcome"
        DAILY_GIFT = "daily_gift"
        PICK = "pick"
        REWARD = "reward"
        REFUND = "refund"
        ADMIN_ADJUST = "admin_adjust"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="coin_ledger_entries"
    )
    # Positive for coins in, negative for coins out.
    amount = models.BigIntegerField()
    reason = models.CharField(max_length=20, choices=Reason.choices)
    prediction = models.ForeignKey(
        "predictions.Prediction",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
    )
    balance_after = models.BigIntegerField()
    admin = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="+",
    )
    note = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["user", "created_at"])]
        constraints = [
            CheckConstraint(condition=Q(balance_after__gte=0), name="coin_ledger_balance_after_not_negative"),
            CheckConstraint(condition=~Q(amount=0), name="coin_ledger_amount_not_zero"),
            CheckConstraint(
                condition=~Q(reason="admin_adjust") | (Q(admin__isnull=False) & ~Q(note="")),
                name="coin_ledger_admin_adjust_has_admin_and_note",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.amount:+} coins ({self.reason}) for user {self.user_id}"

    def save(self, *args, **kwargs) -> None:
        if not self._state.adding:
            raise AppendOnlyError("Coin ledger rows can't be changed.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs) -> None:
        raise AppendOnlyError("Coin ledger rows can't be deleted.")

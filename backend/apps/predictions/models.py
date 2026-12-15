"""
Predictions, answers and picks (DATABASE.md section 6).

"Locked" isn't stored: a prediction is locked when it is `open` and the server
time has passed `locks_at`.
"""

from django.conf import settings
from django.db import models
from django.db.models import CheckConstraint, Q, UniqueConstraint

QUESTION_MAX_LENGTH = 200
RULES_MAX_LENGTH = 500
ANSWER_MAX_LENGTH = 60
MIN_ANSWERS = 2
MAX_ANSWERS = 10


class Prediction(models.Model):
    class Status(models.TextChoices):
        OPEN = "open"
        RESOLVED = "resolved"
        CANCELLED = "cancelled"

    class CancelReason(models.TextChoices):
        MOD = "mod"
        ADMIN = "admin"
        OVERDUE = "overdue"
        ROOM_DELETED = "room_deleted"
        NOT_ENOUGH_PLAYERS = "not_enough_players"

    class Kind(models.TextChoices):
        # A question a mod wrote. A mod gives the result.
        QUESTION = "question"
        # A minigame round (minigames app). The minigame gives the result, never a mod.
        MINIGAME = "minigame"

    room = models.ForeignKey("rooms.Room", on_delete=models.PROTECT, related_name="predictions")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    kind = models.CharField(max_length=20, choices=Kind.choices, default=Kind.QUESTION)
    question = models.CharField(max_length=QUESTION_MAX_LENGTH)
    rules = models.CharField(max_length=RULES_MAX_LENGTH, blank=True, default="")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN)
    # Picks are rejected from this moment on (server time). "Lock now" sets it to now.
    locks_at = models.DateTimeField()
    correct_answer = models.ForeignKey(
        "predictions.Answer", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    # Empty when a minigame gave the result.
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    resolved_at = models.DateTimeField(null=True, blank=True)
    # Null for older results, whose refund rule can be recovered from the answer totals.
    was_refunded = models.BooleanField(null=True)
    # Empty for automatic refunds (overdue, room deleted by account deletion).
    cancelled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancel_reason = models.CharField(max_length=20, choices=CancelReason.choices, null=True, blank=True)
    # Set when an admin removes it. Hidden everywhere after that.
    removed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["room", "status", "created_at"]),
            # For finding forgotten predictions.
            models.Index(fields=["status", "locks_at"]),
        ]
        constraints = [
            CheckConstraint(
                condition=~Q(status="resolved")
                | (Q(correct_answer__isnull=False) & Q(resolved_at__isnull=False)),
                name="prediction_resolved_has_correct_answer",
            ),
            CheckConstraint(
                condition=~Q(status="cancelled")
                | (Q(cancel_reason__isnull=False) & Q(cancelled_at__isnull=False)),
                name="prediction_cancelled_has_reason",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.question} (#{self.pk}, {self.status})"


class Answer(models.Model):
    """One answer option. Running totals are updated in the same transaction as each pick."""

    prediction = models.ForeignKey(Prediction, on_delete=models.PROTECT, related_name="answers")
    text = models.CharField(max_length=ANSWER_MAX_LENGTH)
    # Display order, starting at 0. Also picks the answer's color in the app.
    order = models.IntegerField()
    total_coins = models.BigIntegerField(default=0)
    picker_count = models.IntegerField(default=0)

    class Meta:
        constraints = [
            UniqueConstraint(fields=["prediction", "order"], name="answer_order_unique_per_prediction"),
            CheckConstraint(condition=Q(total_coins__gte=0), name="answer_total_coins_not_negative"),
            CheckConstraint(condition=Q(picker_count__gte=0), name="answer_picker_count_not_negative"),
        ]

    def __str__(self) -> str:
        return f"{self.text} (#{self.pk})"


class Pick(models.Model):
    """A user's coins on one answer. One pick per user per prediction; top-ups add to `amount`."""

    prediction = models.ForeignKey(Prediction, on_delete=models.PROTECT, related_name="picks")
    answer = models.ForeignKey(Answer, on_delete=models.PROTECT, related_name="picks")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="picks")
    # Total coins on this pick, including top-ups.
    amount = models.BigIntegerField()
    # Coins given back when resolved or refunded (0 for a wrong answer).
    reward = models.BigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [models.Index(fields=["user", "created_at"])]
        constraints = [
            UniqueConstraint(fields=["prediction", "user"], name="pick_one_per_user_per_prediction"),
            CheckConstraint(condition=Q(amount__gt=0), name="pick_amount_positive"),
            CheckConstraint(
                condition=Q(reward__isnull=True) | Q(reward__gte=0),
                name="pick_reward_not_negative",
            ),
        ]

    def __str__(self) -> str:
        return f"user {self.user_id}: {self.amount} coins on answer {self.answer_id}"

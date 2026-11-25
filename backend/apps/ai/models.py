"""AI usage counts (DATABASE.md section 8)."""

from django.conf import settings
from django.db import models
from django.db.models import CheckConstraint, Q, UniqueConstraint


class AIUsage(models.Model):
    """
    How many AI calls a user made (or triggered) for one feature on one Manila day.
    Every call is counted. Only the prediction helper has a daily limit in V1.
    """

    class Feature(models.TextChoices):
        PREDICTION_HELPER = "prediction_helper"
        COIN_CHECK = "coin_check"
        FRAME_CHECK = "frame_check"
        TEXT_MODERATION = "text_moderation"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="ai_usage")
    feature = models.CharField(max_length=30, choices=Feature.choices)
    # A calendar day in Asia/Manila.
    date = models.DateField()
    count = models.IntegerField(default=0)

    class Meta:
        verbose_name = "AI usage"
        verbose_name_plural = "AI usage"
        constraints = [
            UniqueConstraint(fields=["user", "feature", "date"], name="ai_usage_one_row_per_day"),
            CheckConstraint(condition=Q(count__gte=0), name="ai_usage_count_not_negative"),
        ]
        indexes = [models.Index(fields=["date", "feature"])]

    def __str__(self) -> str:
        return f"{self.feature} x{self.count} for user {self.user_id} on {self.date}"

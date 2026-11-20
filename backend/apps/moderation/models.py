"""Reports and flagged content (DATABASE.md section 7)."""

from django.conf import settings
from django.db import models
from django.db.models import Q, UniqueConstraint

REPORT_DETAILS_MAX_LENGTH = 300


class ReviewStatus(models.TextChoices):
    OPEN = "open"
    REVIEWED = "reviewed"
    DISMISSED = "dismissed"


class Report(models.Model):
    """A member reporting a room's coin design."""

    class Target(models.TextChoices):
        COIN_DESIGN = "coin_design"

    class Reason(models.TextChoices):
        INAPPROPRIATE = "inappropriate"
        HATEFUL = "hateful"
        SEXUAL = "sexual"
        OTHER = "other"

    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="reports_sent"
    )
    room = models.ForeignKey("rooms.Room", on_delete=models.PROTECT, related_name="reports")
    target = models.CharField(max_length=20, choices=Target.choices, default=Target.COIN_DESIGN)
    reason = models.CharField(max_length=20, choices=Reason.choices)
    details = models.CharField(max_length=REPORT_DETAILS_MAX_LENGTH, blank=True, default="")
    status = models.CharField(max_length=20, choices=ReviewStatus.choices, default=ReviewStatus.OPEN)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["status", "created_at"])]
        constraints = [
            # Stops spam: one open report per person, room and target.
            UniqueConstraint(
                fields=["reporter", "room", "target"],
                condition=Q(status="open"),
                name="report_one_open_per_reporter_room_target",
            ),
        ]

    def __str__(self) -> str:
        return f"Report #{self.pk} on room {self.room_id} ({self.status})"


class FlaggedContent(models.Model):
    """Text saved while AI moderation was off or not answering, waiting for an admin."""

    class Kind(models.TextChoices):
        USERNAME = "username"
        ROOM_NAME = "room_name"
        PREDICTION = "prediction"

    class Reason(models.TextChoices):
        AI_UNAVAILABLE = "ai_unavailable"

    kind = models.CharField(max_length=20, choices=Kind.choices)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="flagged_content"
    )
    room = models.ForeignKey("rooms.Room", null=True, blank=True, on_delete=models.PROTECT, related_name="+")
    prediction = models.ForeignKey(
        "predictions.Prediction", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    # A copy of the text when it was saved.
    text = models.TextField()
    reason = models.CharField(max_length=20, choices=Reason.choices, default=Reason.AI_UNAVAILABLE)
    status = models.CharField(max_length=20, choices=ReviewStatus.choices, default=ReviewStatus.OPEN)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = "flagged content"
        indexes = [models.Index(fields=["status", "created_at"])]

    def __str__(self) -> str:
        return f"{self.kind} by user {self.author_id} ({self.status})"

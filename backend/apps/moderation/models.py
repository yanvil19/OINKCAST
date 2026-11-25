"""Reports and flagged content (DATABASE.md section 7)."""

from django.conf import settings
from django.db import models
from django.db.models import CheckConstraint, Q, UniqueConstraint

REPORT_DETAILS_MAX_LENGTH = 300


class ReviewStatus(models.TextChoices):
    OPEN = "open"
    REVIEWED = "reviewed"
    DISMISSED = "dismissed"


class Report(models.Model):
    """Someone reporting a pixel design: a room's coin, or the frame of a player in a room."""

    class Target(models.TextChoices):
        COIN_DESIGN = "coin_design"
        PROFILE_FRAME = "profile_frame"

    class Reason(models.TextChoices):
        INAPPROPRIATE = "inappropriate"
        HATEFUL = "hateful"
        SEXUAL = "sexual"
        OTHER = "other"

    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="reports_sent"
    )
    # The room with this coin, or the room where the reporter saw the player.
    room = models.ForeignKey("rooms.Room", on_delete=models.PROTECT, related_name="reports")
    # Whose frame it is. Only for frames.
    reported_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="reports_received",
    )
    target = models.CharField(max_length=20, choices=Target.choices, default=Target.COIN_DESIGN)
    reason = models.CharField(max_length=20, choices=Reason.choices)
    details = models.CharField(max_length=REPORT_DETAILS_MAX_LENGTH, blank=True, default="")
    # A copy of the design everyone saw, so admins see what was reported even if the owner
    # changes it before they look.
    design_size = models.IntegerField(null=True, blank=True)
    design_pixels = models.JSONField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=ReviewStatus.choices, default=ReviewStatus.OPEN)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["status", "created_at"])]
        constraints = [
            # Stops spam: one open report per person and coin, or per person and player's frame
            # (whichever room they saw it in).
            UniqueConstraint(
                fields=["reporter", "room"],
                condition=Q(status="open", target="coin_design"),
                name="report_one_open_per_reporter_and_coin",
            ),
            UniqueConstraint(
                fields=["reporter", "reported_user"],
                condition=Q(status="open", target="profile_frame"),
                name="report_one_open_per_reporter_and_frame",
            ),
            CheckConstraint(
                condition=Q(target="coin_design", reported_user__isnull=True)
                | Q(target="profile_frame", reported_user__isnull=False),
                name="report_says_whose_frame_it_is",
            ),
        ]

    def __str__(self) -> str:
        return f"Report #{self.pk} about a {self.target} in room {self.room_id} ({self.status})"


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

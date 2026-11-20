"""Coin designs and starter templates (DATABASE.md section 5)."""

from django.db import models
from django.db.models import CheckConstraint, Q

# V1 coins are 6×6 pixels. 🔵 V2 adds 8, 12 and 16 from the store.
COIN_SIZE = 6
KNOWN_COIN_SIZES = [6, 8, 12, 16]


class CoinDesign(models.Model):
    """A room's coin. When the status isn't `approved`, the app shows the default coin."""

    class Status(models.TextChoices):
        APPROVED = "approved"
        PENDING_REVIEW = "pending_review"
        REJECTED = "rejected"

    room = models.OneToOneField("rooms.Room", on_delete=models.PROTECT, related_name="coin_design")
    size = models.IntegerField(default=COIN_SIZE)
    # A list of size × size colors ("#RRGGBB"), row by row. null = transparent.
    pixels = models.JSONField()
    palette = models.CharField(max_length=40, default="default")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING_REVIEW)
    ai_flag_reason = models.TextField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [models.Index(fields=["status", "updated_at"])]
        constraints = [
            CheckConstraint(condition=Q(size__in=KNOWN_COIN_SIZES), name="coin_design_known_size"),
        ]

    def __str__(self) -> str:
        return f"Coin of room {self.room_id} ({self.status})"


class CoinTemplate(models.Model):
    """Free starter designs: heart, star, cat face."""

    name = models.CharField(max_length=40, unique=True)
    size = models.IntegerField(default=COIN_SIZE)
    pixels = models.JSONField()

    def __str__(self) -> str:
        return self.name

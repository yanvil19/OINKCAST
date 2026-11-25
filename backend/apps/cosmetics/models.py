"""Pixel designs and starter templates (DATABASE.md section 5)."""

from django.db import models
from django.db.models import CheckConstraint, Q

from apps.cosmetics.catalog import BIGGEST_FRAME_SIZE, SMALLEST_FRAME_SIZE


class PixelDesign(models.Model):
    """
    Something a player drew: a room's coin or a player's profile frame. One row per owner, with
    the newest design and its review status, and the design everyone sees: the last approved
    one. `status` is `approved` exactly when they're the same. While the newest design waits for
    review, or after it was rejected, the last approved one stays.
    """

    class Status(models.TextChoices):
        APPROVED = "approved"
        PENDING_REVIEW = "pending_review"
        REJECTED = "rejected"

    size = models.IntegerField()
    # A list of size × size colors ("#RRGGBB"), row by row. null = see-through.
    pixels = models.JSONField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING_REVIEW)
    ai_flag_reason = models.TextField(null=True, blank=True)
    # What everyone sees. null = the default design.
    shown_size = models.IntegerField(null=True, blank=True)
    shown_pixels = models.JSONField(null=True, blank=True)
    # True once an admin rejected a design of this owner, and it stays true: the AI alone never
    # approves their designs again. Otherwise they could save the rejected design once more,
    # right away or after an approved one (SECURITY.md section 13).
    needs_admin_review = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True
        indexes = [models.Index(fields=["status", "updated_at"])]
        constraints = [
            # A sanity range for every size the store may sell. The sizes a player really has
            # are checked when they save (services.clean_pixels).
            CheckConstraint(
                condition=Q(size__gte=SMALLEST_FRAME_SIZE, size__lte=BIGGEST_FRAME_SIZE),
                name="%(class)s_size_in_range",
            ),
            CheckConstraint(
                condition=Q(shown_size__isnull=True, shown_pixels__isnull=True)
                | Q(
                    shown_size__gte=SMALLEST_FRAME_SIZE,
                    shown_size__lte=BIGGEST_FRAME_SIZE,
                    shown_pixels__isnull=False,
                ),
                name="%(class)s_shown_size_and_pixels_together",
            ),
        ]


class DesignTemplate(models.Model):
    """A free starter drawing for the designers: heart, star, cat face, piggy."""

    name = models.CharField(max_length=40, unique=True)
    size = models.IntegerField()
    pixels = models.JSONField()

    def __str__(self) -> str:
        return self.name

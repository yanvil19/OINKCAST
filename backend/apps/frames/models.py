"""Profile frames (DATABASE.md section 5)."""

from django.conf import settings
from django.db import models

from apps.cosmetics.models import PixelDesign


class ProfileFrame(PixelDesign):
    """A player's own pixel frame: their newest design, and the one other players see."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="profile_frame"
    )

    class Meta(PixelDesign.Meta):
        pass

    def __str__(self) -> str:
        return f"Frame of user {self.user_id} ({self.status})"

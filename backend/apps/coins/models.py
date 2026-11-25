"""Room coins (DATABASE.md section 5)."""

from django.db import models

from apps.cosmetics.models import PixelDesign


class CoinDesign(PixelDesign):
    """A room's coin: the owner's newest design, and the one the room shows."""

    room = models.OneToOneField("rooms.Room", on_delete=models.PROTECT, related_name="coin_design")

    class Meta(PixelDesign.Meta):
        pass

    def __str__(self) -> str:
        return f"Coin of room {self.room_id} ({self.status})"

from django.contrib import admin

from apps.common.admin_helpers import ReadOnlyModelAdmin
from apps.minigames.models import MinigameRound


@admin.register(MinigameRound)
class MinigameRoundAdmin(ReadOnlyModelAdmin):
    """Read-only: rounds only change by being played. The seed lets a result be checked."""

    list_display = ("id", "game", "prediction", "played_at", "created_at")
    list_filter = ("game",)
    search_fields = ("prediction__question",)
    readonly_fields = ("prediction", "game", "entrants", "seed", "outcome", "played_at", "created_at")

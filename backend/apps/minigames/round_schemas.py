"""
The minigame part of a prediction's view. It lives apart from schemas.py because
predictions/schemas.py imports it, while schemas.py imports PredictionView for the replay.
"""

from datetime import datetime
from typing import Any

from ninja import Schema

from apps.minigames.models import MinigameRound
from apps.minigames.registry import get_minigame
from apps.predictions.models import Answer


class MinigameEntrantView(Schema):
    # The answer players pick for this entrant.
    answer_id: int
    # What players may see about it, by the minigame's rules (e.g. a pig's traits).
    traits: dict[str, str]


class MinigameRoundView(Schema):
    """A minigame round, as part of its prediction."""

    id: int
    game: str
    entrants: list[MinigameEntrantView]
    is_played: bool
    played_at: datetime | None


def build_minigame_round_view(minigame_round: MinigameRound, answers: list[Answer]) -> dict[str, Any]:
    """The round's entrants next to their answers. `answers` are the prediction's, in order."""
    minigame = get_minigame(minigame_round.game)
    entrants = []
    for answer in answers:
        entrant = minigame_round.entrants[answer.order]
        entrants.append(
            {
                "answer_id": answer.pk,
                "traits": minigame.describe_entrant(entrant, is_played=minigame_round.is_played),
            }
        )
    return {
        "id": minigame_round.pk,
        "game": minigame_round.game,
        "entrants": entrants,
        "is_played": minigame_round.is_played,
        "played_at": minigame_round.played_at,
    }

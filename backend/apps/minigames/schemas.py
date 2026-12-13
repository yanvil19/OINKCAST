"""Request and response shapes for minigames."""

from typing import Any

from ninja import Field, Schema

from apps.minigames.minigame import Minigame
from apps.minigames.models import MINIGAME_KEY_MAX_LENGTH, MinigameRound
from apps.predictions.models import MAX_ANSWERS
from apps.predictions.schemas import PredictionView

# Same as predictions/schemas.py: the real limits come from system settings.
LONGEST_TIMER_SECONDS = 2_592_000


class MinigameInfoView(Schema):
    key: str
    name: str
    description: str
    min_entrants: int
    max_entrants: int
    default_entrants: int


class StartMinigameRequest(Schema):
    game: str = Field(..., min_length=1, max_length=MINIGAME_KEY_MAX_LENGTH)
    entrant_count: int = Field(..., ge=1, le=MAX_ANSWERS)
    timer_seconds: int = Field(..., ge=1, le=LONGEST_TIMER_SECONDS)


class PigFartFeedRequest(Schema):
    feed_count: int = Field(..., ge=0)


class MinigameReplayView(Schema):
    """What happened when a round was played, for watching it in the app."""

    round_id: int
    game: str
    # The minigame's own record of what happened (for the pig race: every pig's place at
    # each step). Each minigame's frontend reads its own.
    outcome: dict[str, Any]
    # The finished prediction for the viewer: the result, their pick and every entrant's
    # traits. Watching a round live needs it, and the lists may not have it yet.
    prediction: PredictionView


def build_minigame_info_view(minigame: Minigame) -> dict[str, Any]:
    return {
        "key": minigame.key,
        "name": minigame.name,
        "description": minigame.description,
        "min_entrants": minigame.min_entrants,
        "max_entrants": minigame.max_entrants,
        "default_entrants": minigame.default_entrants,
    }


def build_minigame_replay_view(
    minigame_round: MinigameRound, prediction_view: dict[str, Any]
) -> dict[str, Any]:
    return {
        "round_id": minigame_round.pk,
        "game": minigame_round.game,
        "outcome": minigame_round.outcome or {},
        "prediction": prediction_view,
    }

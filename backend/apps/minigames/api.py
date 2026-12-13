"""Minigame endpoints (BACKEND.md section 4, "Minigames")."""

from typing import Any

from django.http import HttpRequest
from ninja import Router

from apps.adminpanel.permissions import is_admin_session
from apps.common import rate_limits
from apps.minigames import services as minigame_services
from apps.minigames.pig_fart import live_round
from apps.minigames.schemas import (
    MinigameInfoView,
    MinigameReplayView,
    PigFartFeedRequest,
    StartMinigameRequest,
    build_minigame_info_view,
    build_minigame_replay_view,
)
from apps.predictions.api import prediction_response
from apps.predictions.schemas import PredictionView
from apps.rooms import services as room_services
from apps.rooms.permissions import Role, require_room_role

router = Router(tags=["minigames"])


@router.get("/predictions/{int:prediction_id}/pig-fart")
def get_pig_fart(request: HttpRequest, prediction_id: int) -> dict[str, Any]:
    """Read Pig Fart's public state and feed the pig automatically if a turn expires."""
    viewer_is_admin = is_admin_session(request)
    round = live_round.find_visible_round(request.user, prediction_id, viewer_is_admin)
    if live_round.is_advance_due(round):
        minigame_services.play_round(round.pk)
        round = live_round.find_visible_round(request.user, prediction_id, viewer_is_admin)
    return live_round.public_state(round)


@router.post("/predictions/{int:prediction_id}/pig-fart/feed")
def feed_pig_fart(request: HttpRequest, prediction_id: int, payload: PigFartFeedRequest) -> dict[str, Any]:
    """Feed the pig on the signed-in player's turn."""
    round = live_round.find_visible_round(request.user, prediction_id, is_admin_session(request))
    return live_round.public_state(live_round.manual_feed(request.user, round, payload.feed_count))


@router.get("/minigames", response=list[MinigameInfoView])
def list_minigames(request: HttpRequest) -> list[dict[str, Any]]:
    """Every minigame a mod can start in a room."""
    return [build_minigame_info_view(minigame) for minigame in minigame_services.list_minigames()]


@router.post("/rooms/{int:room_id}/minigames", response=PredictionView)
def start_minigame(request: HttpRequest, room_id: int, payload: StartMinigameRequest) -> dict[str, Any]:
    """Start a minigame round in a room (owner or mod). It shows up as a prediction."""
    # Check the role before counting, so other members can't use up the room's limit.
    # Minigames share the room's limit for new predictions.
    room = room_services.get_room(room_id)
    require_room_role(request.user, room, Role.MOD)
    rate_limits.check_rate_limit("create_prediction", room.pk, rate_limits.CREATE_PREDICTION_PER_ROOM)

    prediction = minigame_services.start_minigame(
        user=request.user,
        room_id=room.pk,
        game_key=payload.game,
        entrant_count=payload.entrant_count,
        timer_seconds=payload.timer_seconds,
    )
    return prediction_response(request, prediction.pk)


@router.get("/predictions/{int:prediction_id}/replay", response=MinigameReplayView)
def get_replay(request: HttpRequest, prediction_id: int) -> dict[str, Any]:
    """
    What happened in a minigame prediction's round, for watching it (e.g. the race), with
    the finished prediction. Anyone who can see the room.
    """
    minigame_round = minigame_services.get_played_round(
        user=request.user, prediction_id=prediction_id, viewer_is_admin=is_admin_session(request)
    )
    return build_minigame_replay_view(minigame_round, prediction_response(request, prediction_id))

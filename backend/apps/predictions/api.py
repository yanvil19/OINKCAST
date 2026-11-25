"""Prediction endpoints (BACKEND.md section 4, "Predictions")."""

from typing import Any, Literal

from django.http import HttpRequest
from ninja import Query, Router

from apps.adminpanel.permissions import is_admin_session
from apps.common import clock, rate_limits
from apps.common.pagination import Page, PageParams, paginate
from apps.minigames import services as minigame_services
from apps.predictions import services as prediction_services
from apps.predictions.models import QUESTION_MAX_LENGTH
from apps.predictions.schemas import (
    CreatePredictionRequest,
    MakePickRequest,
    PickResponse,
    PredictionView,
    ResolvePredictionRequest,
    build_prediction_view,
)
from apps.rooms import services as room_services
from apps.rooms.errors import RoomNotFoundError
from apps.rooms.permissions import Role, can_view_room, require_room_role
from apps.sitesettings.services import get_system_settings

router = Router(tags=["predictions"])


def prediction_response(request: HttpRequest, prediction_id: int) -> dict[str, Any]:
    """A fresh view of one prediction for the current user."""
    prediction = prediction_services.get_prediction_with_answers(prediction_id)
    my_picks = prediction_services.my_picks_by_prediction_id(request.user, [prediction.pk])
    return build_prediction_view(
        prediction,
        my_pick=my_picks.get(prediction.pk),
        overdue_refund_days=get_system_settings().overdue_refund_days,
        current_time=clock.now(),
    )


@router.get("/rooms/{int:room_id}/predictions", response=Page[PredictionView])
def list_room_predictions(
    request: HttpRequest,
    room_id: int,
    page_params: Query[PageParams],
    state: Literal["active", "past"] = "active",
    search: str = Query("", max_length=QUESTION_MAX_LENGTH),
) -> dict[str, Any]:
    """
    Active or past predictions of a room, with my pick and the server time. `search` keeps the
    predictions whose question contains it.
    """
    room = room_services.get_room(room_id)
    if not can_view_room(request.user, room, viewer_is_admin=is_admin_session(request)):
        raise RoomNotFoundError()

    # V1 has no background jobs, so loading the room is when due work happens (BACKEND.md
    # section 5). Minigames whose picks closed are played first, so they get their result
    # instead of a refund.
    minigame_services.play_due_rounds(room_id=room.pk)
    prediction_services.refund_overdue_predictions(room_id=room.pk)

    predictions = prediction_services.room_predictions(room, state, search)
    page = paginate(predictions, page_params)
    prediction_ids = [prediction.pk for prediction in page.items]
    my_picks = prediction_services.my_picks_by_prediction_id(request.user, prediction_ids)
    overdue_refund_days = get_system_settings().overdue_refund_days
    current_time = clock.now()

    items = [
        build_prediction_view(
            prediction,
            my_pick=my_picks.get(prediction.pk),
            overdue_refund_days=overdue_refund_days,
            current_time=current_time,
        )
        for prediction in page.items
    ]
    return {"items": items, **page.info()}


@router.post("/rooms/{int:room_id}/predictions", response=PredictionView)
def create_prediction(request: HttpRequest, room_id: int, payload: CreatePredictionRequest) -> dict[str, Any]:
    """Create a prediction (owner or mod)."""
    # Check the role before counting, so other members can't use up the room's limit.
    room = room_services.get_room(room_id)
    require_room_role(request.user, room, Role.MOD)
    rate_limits.check_rate_limit("create_prediction", room.pk, rate_limits.CREATE_PREDICTION_PER_ROOM)

    prediction = prediction_services.create_prediction(
        user=request.user,
        room_id=room.pk,
        question=payload.question,
        answers=payload.answers,
        rules=payload.rules,
        timer_seconds=payload.timer_seconds,
    )
    return prediction_response(request, prediction.pk)


@router.get("/predictions/{int:prediction_id}", response=PredictionView)
def get_prediction(request: HttpRequest, prediction_id: int) -> dict[str, Any]:
    """
    One prediction with my pick, for anyone who can see its room. A room page only has the
    pages of predictions it shows, so it asks for the others one by one (e.g. for a live result).
    """
    prediction = prediction_services.get_viewable_prediction(
        user=request.user, prediction_id=prediction_id, viewer_is_admin=is_admin_session(request)
    )
    return prediction_response(request, prediction.pk)


@router.post("/predictions/{int:prediction_id}/picks", response=PickResponse)
def make_pick(request: HttpRequest, prediction_id: int, payload: MakePickRequest) -> dict[str, Any]:
    """Place a pick, or add coins to my pick."""
    rate_limits.check_rate_limit("make_pick", request.user.pk, rate_limits.MAKE_PICK)
    result = prediction_services.make_pick(
        user=request.user,
        prediction_id=prediction_id,
        answer_id=payload.answer_id,
        amount=payload.amount,
    )
    return {"prediction": prediction_response(request, result.prediction_id), "balance": result.balance}


@router.post("/predictions/{int:prediction_id}/lock", response=PredictionView)
def lock_prediction_now(request: HttpRequest, prediction_id: int) -> dict[str, Any]:
    """Lock now, before the timer ends (owner or mod)."""
    rate_limits.check_rate_limit("lock_resolve_cancel", request.user.pk, rate_limits.LOCK_RESOLVE_OR_CANCEL)
    prediction_services.lock_prediction_now(user=request.user, prediction_id=prediction_id)
    return prediction_response(request, prediction_id)


@router.post("/predictions/{int:prediction_id}/resolve", response=PredictionView)
def resolve_prediction(
    request: HttpRequest, prediction_id: int, payload: ResolvePredictionRequest
) -> dict[str, Any]:
    """Pick the correct answer and give out rewards (owner or mod). Locks first if still open."""
    rate_limits.check_rate_limit("lock_resolve_cancel", request.user.pk, rate_limits.LOCK_RESOLVE_OR_CANCEL)
    prediction_services.resolve_prediction(
        user=request.user,
        prediction_id=prediction_id,
        correct_answer_id=payload.correct_answer_id,
    )
    return prediction_response(request, prediction_id)


@router.post("/predictions/{int:prediction_id}/cancel", response=PredictionView)
def cancel_prediction(request: HttpRequest, prediction_id: int) -> dict[str, Any]:
    """Cancel and refund everyone (owner or mod)."""
    rate_limits.check_rate_limit("lock_resolve_cancel", request.user.pk, rate_limits.LOCK_RESOLVE_OR_CANCEL)
    prediction_services.cancel_prediction(user=request.user, prediction_id=prediction_id)
    return prediction_response(request, prediction_id)

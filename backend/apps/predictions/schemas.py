"""Request and response shapes for predictions and picks."""

from datetime import datetime, timedelta
from typing import Any

from ninja import Field, Schema

from apps.common.schemas import UserSummary, user_summary
from apps.minigames.round_schemas import MinigameRoundView, build_minigame_round_view
from apps.predictions.models import (
    MAX_ANSWERS,
    MIN_ANSWERS,
    QUESTION_MAX_LENGTH,
    RULES_MAX_LENGTH,
    Pick,
    Prediction,
)
from apps.predictions.rewards import is_refund_outcome

# The biggest number of coins one request may name. The real limit comes from
# system settings and the user's balance; this only stops silly numbers.
LARGEST_PICK_AMOUNT = 1_000_000
LONGEST_TIMER_SECONDS = 2_592_000


class CreatePredictionRequest(Schema):
    question: str = Field(..., min_length=1, max_length=QUESTION_MAX_LENGTH)
    answers: list[str] = Field(..., min_length=MIN_ANSWERS, max_length=MAX_ANSWERS)
    rules: str = Field("", max_length=RULES_MAX_LENGTH)
    timer_seconds: int = Field(..., ge=1, le=LONGEST_TIMER_SECONDS)


class MakePickRequest(Schema):
    answer_id: int
    amount: int = Field(..., ge=1, le=LARGEST_PICK_AMOUNT)


class ResolvePredictionRequest(Schema):
    correct_answer_id: int


class AnswerView(Schema):
    id: int
    text: str
    order: int
    total_coins: int
    picker_count: int


class MyPickView(Schema):
    answer_id: int
    amount: int
    # Coins given back when resolved or refunded. Empty while the prediction is open.
    reward: int | None


class PredictionView(Schema):
    id: int
    room_id: int
    # "question" (a mod gives the result) or "minigame" (playing it gives the result).
    kind: str
    question: str
    rules: str
    status: str
    # Open but past `locks_at` (server time).
    is_locked: bool
    locks_at: datetime
    created_at: datetime
    created_by: UserSummary
    answers: list[AnswerView]
    total_coin_pool: int
    correct_answer_id: int | None
    resolved_at: datetime | None
    cancelled_at: datetime | None
    cancel_reason: str | None
    # Everyone got their coins back (cancelled, nobody picked the correct answer,
    # or only one answer had picks).
    was_refunded: bool
    # When an open prediction is refunded automatically if nobody resolves it.
    overdue_refund_at: datetime | None
    my_pick: MyPickView | None
    # The minigame round, for predictions of kind "minigame". Empty otherwise.
    minigame: MinigameRoundView | None
    server_time: datetime


class PickResponse(Schema):
    prediction: PredictionView
    balance: int


def build_prediction_view(
    prediction: Prediction,
    *,
    my_pick: Pick | None,
    overdue_refund_days: int,
    current_time: datetime,
) -> dict[str, Any]:
    """Everything the app shows about one prediction, for one viewer."""
    answers = sorted(prediction.answers.all(), key=lambda answer: answer.order)
    coins_by_answer_id = {answer.pk: answer.total_coins for answer in answers}
    total_coin_pool = sum(coins_by_answer_id.values())

    is_open = prediction.status == Prediction.Status.OPEN
    was_refunded = False
    if prediction.status == Prediction.Status.CANCELLED:
        was_refunded = True
    elif prediction.status == Prediction.Status.RESOLVED:
        was_refunded = is_refund_outcome(coins_by_answer_id, prediction.correct_answer_id)

    overdue_refund_at = None
    if is_open:
        overdue_refund_at = prediction.locks_at + timedelta(days=overdue_refund_days)

    minigame_view = None
    if prediction.kind == Prediction.Kind.MINIGAME:
        minigame_view = build_minigame_round_view(prediction.minigame_round, answers)

    my_pick_view = None
    if my_pick is not None:
        my_pick_view = {
            "answer_id": my_pick.answer_id,
            "amount": my_pick.amount,
            "reward": my_pick.reward,
        }

    return {
        "id": prediction.pk,
        "room_id": prediction.room_id,
        "kind": prediction.kind,
        "question": prediction.question,
        "rules": prediction.rules,
        "status": prediction.status,
        "is_locked": is_open and current_time >= prediction.locks_at,
        "locks_at": prediction.locks_at,
        "created_at": prediction.created_at,
        "created_by": user_summary(prediction.created_by),
        "answers": [
            {
                "id": answer.pk,
                "text": answer.text,
                "order": answer.order,
                "total_coins": answer.total_coins,
                "picker_count": answer.picker_count,
            }
            for answer in answers
        ],
        "total_coin_pool": total_coin_pool,
        "correct_answer_id": prediction.correct_answer_id,
        "resolved_at": prediction.resolved_at,
        "cancelled_at": prediction.cancelled_at,
        "cancel_reason": prediction.cancel_reason,
        "was_refunded": was_refunded,
        "overdue_refund_at": overdue_refund_at,
        "my_pick": my_pick_view,
        "minigame": minigame_view,
        "server_time": current_time,
    }

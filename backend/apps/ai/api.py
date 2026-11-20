"""AI endpoints (BACKEND.md section 4, "AI")."""

from typing import Any

from django.http import HttpRequest
from ninja import Router

from apps.ai import services as ai_services
from apps.ai.schemas import PredictionHelperRequest, PredictionHelperResponse
from apps.rooms import services as room_services
from apps.rooms.permissions import Role, require_room_role

router = Router(tags=["ai"])


@router.post("/ai/prediction-helper", response=PredictionHelperResponse)
def prediction_helper(request: HttpRequest, payload: PredictionHelperRequest) -> dict[str, Any]:
    """
    Turn a rough idea into a question, answers and result rules (room owner or mod).
    Limited per user per Manila day (system setting).
    """
    room = room_services.get_room(payload.room_id)
    require_room_role(request.user, room, Role.MOD)

    suggestion = ai_services.suggest_prediction(user=request.user, idea=payload.idea.strip())
    return {
        "question": suggestion.question,
        "answers": suggestion.answers,
        "rules": suggestion.rules,
        "uses_left": suggestion.uses_left,
    }

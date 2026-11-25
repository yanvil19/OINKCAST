"""Report endpoints (BACKEND.md section 4, "Moderation")."""

from typing import Any

from django.http import HttpRequest
from ninja import Router

from apps.common import rate_limits
from apps.common.schemas import OkResponse
from apps.moderation import services as moderation_services
from apps.moderation.schemas import ReportDesignRequest

router = Router(tags=["moderation"])


@router.post("/rooms/{int:room_id}/coin/report", response=OkResponse)
def report_coin_design(request: HttpRequest, room_id: int, payload: ReportDesignRequest) -> dict[str, Any]:
    """Report a room's coin design. Members can report their rooms; anyone can report public rooms."""
    rate_limits.check_rate_limit("report", request.user.pk, rate_limits.REPORT)
    moderation_services.report_coin_design(
        reporter=request.user,
        room_id=room_id,
        reason=payload.reason,
        details=payload.details,
    )
    return {"ok": True}


@router.post("/rooms/{int:room_id}/members/{int:user_id}/frame/report", response=OkResponse)
def report_frame(
    request: HttpRequest, room_id: int, user_id: int, payload: ReportDesignRequest
) -> dict[str, Any]:
    """Report the frame of a player in this room. Anyone who can see the room's members can."""
    rate_limits.check_rate_limit("report", request.user.pk, rate_limits.REPORT)
    moderation_services.report_frame(
        reporter=request.user,
        room_id=room_id,
        reported_user_id=user_id,
        reason=payload.reason,
        details=payload.details,
    )
    return {"ok": True}

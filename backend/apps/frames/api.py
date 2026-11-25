"""The profile frame endpoint (BACKEND.md section 4, "Pixel designs")."""

from typing import Any

from django.http import HttpRequest
from ninja import Router

from apps.common import rate_limits
from apps.cosmetics.schemas import OwnDesignView, SaveDesignRequest, build_own_design_view
from apps.frames import services as frame_services

router = Router(tags=["frames"])


@router.put("/me/frame", response=OwnDesignView)
def save_my_frame(request: HttpRequest, payload: SaveDesignRequest) -> dict[str, Any]:
    """Save my own profile frame. Runs the AI design check first."""
    rate_limits.check_rate_limit("save_frame", request.user.pk, rate_limits.SAVE_FRAME)
    frame = frame_services.save_frame(user=request.user, size=payload.size, pixels=payload.pixels)
    return build_own_design_view(frame)

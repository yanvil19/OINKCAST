"""The room coin endpoint (BACKEND.md section 4, "Pixel designs")."""

from typing import Any

from django.http import HttpRequest
from ninja import Router

from apps.coins import services as coin_services
from apps.common import rate_limits
from apps.cosmetics.schemas import OwnDesignView, SaveDesignRequest, build_own_design_view

router = Router(tags=["coins"])


@router.put("/rooms/{int:room_id}/coin", response=OwnDesignView)
def save_coin_design(request: HttpRequest, room_id: int, payload: SaveDesignRequest) -> dict[str, Any]:
    """Save the room's coin design (owner). Runs the AI design check first."""
    rate_limits.check_rate_limit("save_coin_design", request.user.pk, rate_limits.SAVE_COIN_DESIGN)
    coin_design = coin_services.save_coin_design(
        user=request.user,
        room_id=room_id,
        size=payload.size,
        pixels=payload.pixels,
    )
    return build_own_design_view(coin_design)

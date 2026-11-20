"""Coin endpoints (BACKEND.md section 4, "Coins")."""

from typing import Any

from django.http import HttpRequest
from ninja import Router

from apps.coins import services as coin_services
from apps.coins.models import COIN_SIZE
from apps.coins.palette import DEFAULT_PALETTE_COLORS, DEFAULT_PALETTE_ID
from apps.coins.schemas import (
    CoinDesignView,
    CoinTemplateView,
    PaletteResponse,
    SaveCoinDesignRequest,
    build_coin_design_view,
)
from apps.common import rate_limits

router = Router(tags=["coins"])


@router.get("/coins/palette", response=PaletteResponse)
def get_palette(request: HttpRequest) -> dict[str, Any]:
    """The default palette colors for the coin designer."""
    colors = [{"name": name, "hex": hex_color} for name, hex_color in DEFAULT_PALETTE_COLORS.items()]
    return {"id": DEFAULT_PALETTE_ID, "size": COIN_SIZE, "colors": colors, "allows_transparent": True}


@router.get("/coins/templates", response=list[CoinTemplateView])
def list_templates(request: HttpRequest) -> list[Any]:
    """Free starter templates (heart, star, cat face). A short fixed list, so not paginated."""
    return list(coin_services.starter_templates())


@router.put("/rooms/{int:room_id}/coin", response=CoinDesignView)
def save_coin_design(request: HttpRequest, room_id: int, payload: SaveCoinDesignRequest) -> dict[str, Any]:
    """Save the room's coin design (owner). Runs the AI coin check first."""
    rate_limits.check_rate_limit("save_coin_design", request.user.pk, rate_limits.SAVE_COIN_DESIGN)
    coin_design = coin_services.save_coin_design(
        user=request.user,
        room_id=room_id,
        size=payload.size,
        pixels=payload.pixels,
    )
    return build_coin_design_view(coin_design)

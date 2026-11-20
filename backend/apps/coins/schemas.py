"""Request and response shapes for coins."""

from datetime import datetime
from typing import Annotated, Any

from ninja import Field, Schema
from pydantic import StringConstraints

from apps.coins.models import CoinDesign

# 16 × 16 is the biggest size planned (V2). Anything longer is refused before
# the service even looks at it.
LONGEST_PIXEL_LIST = 16 * 16
HEX_COLOR_LENGTH = 7

# One pixel: a "#RRGGBB" color, or null for transparent.
PixelColor = Annotated[str, StringConstraints(max_length=HEX_COLOR_LENGTH)] | None


class PaletteColor(Schema):
    name: str
    hex: str


class PaletteResponse(Schema):
    id: str
    size: int
    colors: list[PaletteColor]
    allows_transparent: bool


class CoinTemplateView(Schema):
    id: int
    name: str
    size: int
    pixels: list[str | None]


class CoinView(Schema):
    """A coin as everyone sees it (only approved designs)."""

    size: int
    pixels: list[str | None]


class CoinDesignView(Schema):
    """The room owner's view of their design, including its review status."""

    id: int
    size: int
    pixels: list[str | None]
    status: str
    ai_flag_reason: str | None
    updated_at: datetime


class SaveCoinDesignRequest(Schema):
    size: int = Field(..., ge=1, le=16)
    pixels: list[PixelColor] = Field(..., max_length=LONGEST_PIXEL_LIST)


def build_coin_design_view(coin_design: CoinDesign) -> dict[str, Any]:
    return {
        "id": coin_design.pk,
        "size": coin_design.size,
        "pixels": coin_design.pixels,
        "status": coin_design.status,
        "ai_flag_reason": coin_design.ai_flag_reason,
        "updated_at": coin_design.updated_at,
    }

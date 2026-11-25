"""Request and response shapes every pixel design shares, and the drawing kit."""

from datetime import datetime
from typing import Annotated, Any

from ninja import Field, Schema
from pydantic import StringConstraints

from apps.cosmetics.catalog import BIGGEST_FRAME_SIZE, SMALLEST_FRAME_SIZE
from apps.cosmetics.models import PixelDesign

# Anything longer is refused before a service even looks at it.
LONGEST_PIXEL_LIST = BIGGEST_FRAME_SIZE * BIGGEST_FRAME_SIZE
HEX_COLOR_LENGTH = 7

# One pixel: a "#RRGGBB" color, or null for see-through.
PixelColor = Annotated[str, StringConstraints(max_length=HEX_COLOR_LENGTH)] | None


class DesignView(Schema):
    """A design as everyone sees it (only approved ones)."""

    size: int
    pixels: list[str | None]


class OwnDesignView(Schema):
    """The owner's view of their newest design, including its review status."""

    id: int
    size: int
    pixels: list[str | None]
    status: str
    ai_flag_reason: str | None
    updated_at: datetime


class SaveDesignRequest(Schema):
    size: int = Field(..., ge=SMALLEST_FRAME_SIZE, le=BIGGEST_FRAME_SIZE)
    pixels: list[PixelColor] = Field(..., max_length=LONGEST_PIXEL_LIST)


class SeenDesignRequest(Schema):
    """The design the admin was looking at, so a decision never counts for another one."""

    pixels: list[PixelColor] = Field(..., max_length=LONGEST_PIXEL_LIST)


class PaletteColorView(Schema):
    name: str
    hex: str


class PaletteView(Schema):
    id: str
    name: str
    colors: list[PaletteColorView]


class DesignTemplateView(Schema):
    id: int
    name: str
    size: int
    pixels: list[str | None]


class DrawingKitResponse(Schema):
    """Everything the designers offer this player."""

    sizes: list[int]
    palettes: list[PaletteView]
    templates: list[DesignTemplateView]


def build_own_design_view(design: PixelDesign) -> dict[str, Any]:
    return {
        "id": design.pk,
        "size": design.size,
        "pixels": design.pixels,
        "status": design.status,
        "ai_flag_reason": design.ai_flag_reason,
        "updated_at": design.updated_at,
    }

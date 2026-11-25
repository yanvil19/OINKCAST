"""The drawing kit endpoint (BACKEND.md section 4, "Pixel designs")."""

from typing import Any

from django.http import HttpRequest
from ninja import Router

from apps.cosmetics import services as cosmetics_services
from apps.cosmetics.schemas import DrawingKitResponse

router = Router(tags=["cosmetics"])


@router.get("/me/drawing-kit", response=DrawingKitResponse)
def get_drawing_kit(request: HttpRequest) -> dict[str, Any]:
    """
    The frame sizes and palettes I may draw with, and the free starter templates. Short fixed
    lists, so not paginated.
    """
    kit = cosmetics_services.drawing_kit_of(request.user)
    return {
        "sizes": list(kit.sizes),
        "palettes": list(kit.palettes),
        "templates": list(cosmetics_services.design_templates()),
    }

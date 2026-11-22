"""Landing page endpoints (BACKEND.md section 4, "Landing")."""

from typing import Any

from django.http import HttpRequest
from ninja import Router

from apps.landing.schemas import LandingStatsResponse
from apps.landing.services import get_landing_stats

router = Router(tags=["landing"])


@router.get("/landing", auth=None, response=LandingStatsResponse)
def landing_stats(request: HttpRequest) -> dict[str, Any]:
    """Coins in every piggy bank and players online by country. No login needed, 10 seconds old at most."""
    return get_landing_stats()

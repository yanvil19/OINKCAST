"""Piggy bank endpoints (BACKEND.md section 4, "Piggy Bank")."""

from typing import Any

from django.http import HttpRequest
from ninja import Query, Router

from apps.common.pagination import Page, PageParams, paginate
from apps.minigames.services import play_due_rounds
from apps.piggybank import services as piggybank_services
from apps.piggybank.schemas import (
    CollectGiftResponse,
    LedgerEntryView,
    PiggyBankResponse,
    build_ledger_entry_view,
    build_piggy_bank_response,
)
from apps.predictions.services import refund_overdue_predictions
from apps.sitesettings.services import get_system_settings

router = Router(tags=["piggybank"])


@router.get("/piggybank", response=PiggyBankResponse)
def get_piggy_bank(request: HttpRequest) -> dict[str, Any]:
    """My balance and when the next gift is ready."""
    # Minigames with my picks are played, and forgotten predictions with my picks are
    # refunded, when I look (BACKEND.md section 5).
    play_due_rounds(user_id=request.user.pk)
    refund_overdue_predictions(user_id=request.user.pk)
    piggy_bank = piggybank_services.get_piggy_bank(request.user)
    return build_piggy_bank_response(piggy_bank, daily_gift_coins=get_system_settings().daily_gift_coins)


@router.post("/piggybank/gift", response=CollectGiftResponse)
def collect_daily_gift(request: HttpRequest) -> dict[str, Any]:
    """Open the daily gift box. Fails with gift_not_ready if it isn't ready yet."""
    coins_added, piggy_bank = piggybank_services.collect_daily_gift(request.user)
    response = build_piggy_bank_response(piggy_bank, daily_gift_coins=get_system_settings().daily_gift_coins)
    return {**response, "coins_added": coins_added}


@router.get("/piggybank/history", response=Page[LedgerEntryView])
def coin_history(request: HttpRequest, page_params: Query[PageParams]) -> dict[str, Any]:
    """My coin history, newest first."""
    entries = piggybank_services.ledger_history(request.user)
    page = paginate(entries, page_params)
    items = [build_ledger_entry_view(entry) for entry in page.items]
    return {"items": items, **page.info()}

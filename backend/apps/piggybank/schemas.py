"""Response shapes for the piggy bank and coin history."""

from datetime import datetime
from typing import Any

from ninja import Schema

from apps.common import clock
from apps.piggybank.models import CoinLedger, PiggyBank
from apps.piggybank.services import get_gift_status

REMOVED_PREDICTION_TEXT = "(removed prediction)"


class PiggyBankResponse(Schema):
    balance: int
    gift_ready: bool
    next_gift_at: datetime | None
    daily_gift_coins: int
    server_time: datetime


class CollectGiftResponse(PiggyBankResponse):
    coins_added: int


class LedgerPrediction(Schema):
    id: int
    question: str
    room_id: int
    room_name: str


class LedgerEntryView(Schema):
    """One line of my coin history. Admin notes are never shown to users."""

    id: int
    amount: int
    reason: str
    balance_after: int
    prediction: LedgerPrediction | None
    created_at: datetime


def build_piggy_bank_response(piggy_bank: PiggyBank, *, daily_gift_coins: int) -> dict[str, Any]:
    gift_status = get_gift_status(piggy_bank)
    return {
        "balance": piggy_bank.balance,
        "gift_ready": gift_status.is_ready,
        "next_gift_at": gift_status.next_gift_at,
        "daily_gift_coins": daily_gift_coins,
        "server_time": clock.now(),
    }


def build_ledger_entry_view(entry: CoinLedger) -> dict[str, Any]:
    prediction_view = None
    prediction = entry.prediction
    if prediction is not None:
        # A prediction an admin removed is hidden everywhere, including its text.
        is_removed = prediction.removed_at is not None
        prediction_view = {
            "id": prediction.pk,
            "question": REMOVED_PREDICTION_TEXT if is_removed else prediction.question,
            "room_id": prediction.room_id,
            "room_name": prediction.room.name,
        }
    return {
        "id": entry.pk,
        "amount": entry.amount,
        "reason": entry.reason,
        "balance_after": entry.balance_after,
        "prediction": prediction_view,
        "created_at": entry.created_at,
    }

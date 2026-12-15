"""
All coin movement lives here (BACKEND.md section 3, "Coin Safety Rules").

1. Everything runs inside transaction.atomic().
2. The piggy bank row is locked (select_for_update) before reading the balance.
3. The balance never goes below 0 (also a database CHECK).
4. Every change writes a CoinLedger row.
7. Lock order is always: prediction → room → piggy banks (sorted by user id).
   Functions here only lock piggy banks, always sorted, and callers lock any
   prediction or room first.
"""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime, timedelta

from django.db import transaction
from django.db.models import QuerySet, Sum

from apps.accounts.models import User
from apps.common import clock
from apps.piggybank.errors import GiftNotReadyError, InvalidCoinAdjustmentError, NotEnoughCoinsError
from apps.piggybank.models import CoinLedger, PiggyBank
from apps.sitesettings.services import ensure_not_in_maintenance, get_system_settings

GIFT_REFILL_TIME = timedelta(hours=24)


@dataclass(frozen=True)
class GiftStatus:
    is_ready: bool
    next_gift_at: datetime | None


@dataclass(frozen=True)
class CoinReturn:
    """Coins going back to one user for one prediction (a reward or a refund)."""

    user_id: int
    amount: int
    reason: str
    prediction_id: int


# --- Reading ----------------------------------------------------------------


def get_piggy_bank(user: User) -> PiggyBank:
    """The user's piggy bank, without locking it (for showing the balance)."""
    piggy_bank, _created = PiggyBank.objects.get_or_create(user=user)
    return piggy_bank


def total_coins_in_piggy_banks() -> int:
    """All the coins saved in players' piggy banks, for the landing page. Deleted accounts are left out."""
    totals = PiggyBank.objects.filter(user__deleted_at__isnull=True).aggregate(total_coins=Sum("balance"))
    return int(totals["total_coins"] or 0)


def get_gift_status(piggy_bank: PiggyBank) -> GiftStatus:
    """The gift refills 24 hours after it was last opened (BACKEND.md section 5)."""
    if piggy_bank.last_gift_at is None:
        return GiftStatus(is_ready=True, next_gift_at=None)
    next_gift_at = piggy_bank.last_gift_at + GIFT_REFILL_TIME
    is_ready = clock.now() >= next_gift_at
    return GiftStatus(is_ready=is_ready, next_gift_at=None if is_ready else next_gift_at)


def ledger_history(user: User) -> QuerySet[CoinLedger]:
    """The user's coin history, newest first."""
    return (
        CoinLedger.objects.filter(user=user)
        .select_related("prediction", "prediction__room")
        .order_by("-created_at", "-id")
    )


# --- Locking ----------------------------------------------------------------


def lock_piggy_banks(user_ids: Iterable[int]) -> dict[int, PiggyBank]:
    """
    Lock the piggy banks of these users, always in user id order, so two
    transactions can never wait on each other forever. Must run inside a transaction.
    """
    sorted_user_ids = sorted(set(user_ids))
    locked_piggy_banks = {}
    for user_id in sorted_user_ids:
        piggy_bank, _created = PiggyBank.objects.select_for_update().get_or_create(user_id=user_id)
        locked_piggy_banks[user_id] = piggy_bank
    return locked_piggy_banks


def lock_piggy_bank(user_id: int) -> PiggyBank:
    return lock_piggy_banks([user_id])[user_id]


# --- Moving coins (callers hold the piggy bank lock) ------------------------


def add_coins(
    piggy_bank: PiggyBank,
    amount: int,
    reason: str,
    *,
    prediction_id: int | None = None,
    admin: User | None = None,
    note: str = "",
) -> CoinLedger:
    """Put coins into a locked piggy bank and write the ledger row."""
    if amount <= 0:
        raise ValueError("add_coins needs a positive amount.")
    piggy_bank.balance += amount
    piggy_bank.save(update_fields=["balance", "updated_at"])
    return CoinLedger.objects.create(
        user_id=piggy_bank.user_id,
        amount=amount,
        reason=reason,
        prediction_id=prediction_id,
        balance_after=piggy_bank.balance,
        admin=admin,
        note=note,
    )


def take_coins(
    piggy_bank: PiggyBank,
    amount: int,
    reason: str,
    *,
    prediction_id: int | None = None,
    admin: User | None = None,
    note: str = "",
) -> CoinLedger:
    """Take coins out of a locked piggy bank and write the ledger row. Never below 0."""
    if amount <= 0:
        raise ValueError("take_coins needs a positive amount.")
    if piggy_bank.balance < amount:
        raise NotEnoughCoinsError(details={"balance": piggy_bank.balance})
    piggy_bank.balance -= amount
    piggy_bank.save(update_fields=["balance", "updated_at"])
    return CoinLedger.objects.create(
        user_id=piggy_bank.user_id,
        amount=-amount,
        reason=reason,
        prediction_id=prediction_id,
        balance_after=piggy_bank.balance,
        admin=admin,
        note=note,
    )


# --- Features ---------------------------------------------------------------


def collect_daily_gift(user: User) -> tuple[int, PiggyBank]:
    """
    Open the daily gift box. Returns (coins added, piggy bank).

    Checked against last_gift_at inside the locked transaction, so a double
    click can't collect it twice.
    """
    ensure_not_in_maintenance()
    gift_amount = get_system_settings().daily_gift_coins

    with transaction.atomic():
        piggy_bank = lock_piggy_bank(user.pk)
        if not get_gift_status(piggy_bank).is_ready:
            raise GiftNotReadyError()
        add_coins(piggy_bank, gift_amount, CoinLedger.Reason.DAILY_GIFT)
        piggy_bank.last_gift_at = clock.now()
        piggy_bank.save(update_fields=["last_gift_at", "updated_at"])
    return gift_amount, piggy_bank


def give_welcome_coins(user: User) -> int:
    """
    Give the welcome coins after the welcome step. The caller holds the user's
    row lock and has checked this is the first time. Returns the coins given.
    """
    welcome_amount = get_system_settings().welcome_coins
    if welcome_amount <= 0:
        return 0
    piggy_bank = lock_piggy_bank(user.pk)
    add_coins(piggy_bank, welcome_amount, CoinLedger.Reason.WELCOME)
    return welcome_amount


def spend_coins_on_pick(*, user_id: int, amount: int, prediction_id: int) -> PiggyBank:
    """Take the coins for a pick. The caller holds the prediction and room locks."""
    piggy_bank = lock_piggy_bank(user_id)
    take_coins(piggy_bank, amount, CoinLedger.Reason.PICK, prediction_id=prediction_id)
    return piggy_bank


def give_back_coins(coin_returns: list[CoinReturn]) -> None:
    """
    Pay rewards and refunds. Locks every piggy bank involved once, sorted by
    user id, then adds the coins. The caller holds the prediction and room locks.
    """
    coin_returns_with_coins = [coin_return for coin_return in coin_returns if coin_return.amount > 0]
    if not coin_returns_with_coins:
        return

    locked_piggy_banks = lock_piggy_banks(coin_return.user_id for coin_return in coin_returns_with_coins)
    for coin_return in coin_returns_with_coins:
        add_coins(
            locked_piggy_banks[coin_return.user_id],
            coin_return.amount,
            coin_return.reason,
            prediction_id=coin_return.prediction_id,
        )


def adjust_coins_for_admin(*, user: User, amount: int, admin: User, note: str) -> CoinLedger:
    """
    Fix a coin mistake as a logged `admin_adjust` entry. Never used as prizes.
    The caller (adminpanel) checks admin rights and writes the audit log in the
    same transaction.
    """
    if amount == 0:
        raise InvalidCoinAdjustmentError("The adjustment can't be 0 coins.")
    if not note.strip():
        raise InvalidCoinAdjustmentError("A reason is required.")

    piggy_bank = lock_piggy_bank(user.pk)
    if amount > 0:
        return add_coins(piggy_bank, amount, CoinLedger.Reason.ADMIN_ADJUST, admin=admin, note=note)
    return take_coins(piggy_bank, -amount, CoinLedger.Reason.ADMIN_ADJUST, admin=admin, note=note)

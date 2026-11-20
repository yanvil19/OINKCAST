"""Piggy bank tests: daily gift, welcome coins and the append-only coin ledger."""

from datetime import timedelta

import pytest

from apps.common import clock
from apps.common.errors import MaintenanceModeError
from apps.piggybank import services as piggybank_services
from apps.piggybank.errors import GiftNotReadyError
from apps.piggybank.models import AppendOnlyError, CoinLedger, PiggyBank
from conftest import change_settings, make_pick, run_at_the_same_time


def test_new_users_get_an_empty_piggy_bank(make_user) -> None:
    user = make_user(coins=0)

    assert PiggyBank.objects.get(user=user).balance == 0


def test_gift_cannot_be_collected_twice_in_24_hours(make_user) -> None:
    user = make_user(coins=0)

    coins_added, piggy_bank = piggybank_services.collect_daily_gift(user)
    with pytest.raises(GiftNotReadyError):
        piggybank_services.collect_daily_gift(user)

    assert coins_added == 50
    assert piggy_bank.balance == 50
    assert CoinLedger.objects.filter(user=user, reason="daily_gift").count() == 1


def test_gift_is_ready_again_after_24_hours(make_user) -> None:
    user = make_user(coins=0)
    piggybank_services.collect_daily_gift(user)
    PiggyBank.objects.filter(user=user).update(last_gift_at=clock.now() - timedelta(hours=24, seconds=1))

    coins_added, piggy_bank = piggybank_services.collect_daily_gift(user)

    assert coins_added == 50
    assert piggy_bank.balance == 100


def test_gift_amount_comes_from_system_settings(make_user) -> None:
    change_settings(daily_gift_coins=75)
    user = make_user(coins=0)

    coins_added, _piggy_bank = piggybank_services.collect_daily_gift(user)

    assert coins_added == 75


def test_gift_is_paused_in_maintenance_mode(make_user) -> None:
    change_settings(maintenance_mode=True)
    user = make_user(coins=0)

    with pytest.raises(MaintenanceModeError):
        piggybank_services.collect_daily_gift(user)


def test_ledger_rows_can_never_be_changed_or_deleted(make_user) -> None:
    user = make_user(coins=0)
    piggybank_services.collect_daily_gift(user)
    ledger_entry = CoinLedger.objects.get(user=user)

    ledger_entry.amount = 1_000_000
    with pytest.raises(AppendOnlyError):
        ledger_entry.save()
    with pytest.raises(AppendOnlyError):
        ledger_entry.delete()


def test_gift_endpoint_says_when_the_next_gift_is_ready(make_user, api_client) -> None:
    user = make_user(coins=10)
    client = api_client(user)

    first_response = client.post("/api/piggybank/gift")
    second_response = client.post("/api/piggybank/gift")
    piggy_bank_response = client.get("/api/piggybank")

    assert first_response.status_code == 200
    assert first_response.json()["coins_added"] == 50
    assert first_response.json()["balance"] == 60
    assert second_response.status_code == 409
    assert second_response.json()["code"] == "gift_not_ready"
    assert piggy_bank_response.json()["gift_ready"] is False
    assert piggy_bank_response.json()["next_gift_at"] is not None


def test_history_lists_newest_first_with_running_balance(
    make_user, make_room, make_prediction, api_client
) -> None:
    user = make_user(coins=0)
    room = make_room(members=(user,))
    prediction = make_prediction(room=room)
    piggybank_services.collect_daily_gift(user)
    make_pick(user, prediction, answer_index=0, amount=20)

    response = api_client(user).get("/api/piggybank/history")

    assert response.status_code == 200
    entries = response.json()["items"]
    assert [entry["reason"] for entry in entries] == ["pick", "daily_gift"]
    assert [entry["balance_after"] for entry in entries] == [30, 50]
    assert entries[0]["prediction"]["question"] == "Will it rain tomorrow?"
    assert entries[1]["prediction"] is None


@pytest.mark.postgres
@pytest.mark.django_db(transaction=True)
def test_two_gift_clicks_at_once_collect_only_once(make_user) -> None:
    user = make_user(coins=0)

    results = run_at_the_same_time(
        [
            lambda: piggybank_services.collect_daily_gift(user),
            lambda: piggybank_services.collect_daily_gift(user),
        ]
    )

    assert sum(isinstance(result, GiftNotReadyError) for result in results) == 1
    assert PiggyBank.objects.get(user=user).balance == 50

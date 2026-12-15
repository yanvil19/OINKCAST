"""Prediction and pick tests (BACKEND.md section 10)."""

import pytest
from django.db.models import Sum

from apps.common import clock
from apps.common.errors import ContentFlaggedError, MaintenanceModeError
from apps.piggybank.errors import NotEnoughCoinsError
from apps.piggybank.models import CoinLedger
from apps.predictions import services as prediction_services
from apps.predictions.errors import (
    AlreadyPickedOtherAnswerError,
    InvalidPredictionError,
    PredictionAlreadyFinishedError,
    PredictionLockedError,
    PredictionNotOpenError,
)
from apps.predictions.models import Pick, Prediction
from apps.rooms.errors import NotRoomModError, RoomNotFoundError
from apps.rooms.models import Room
from apps.sitesettings.services import get_system_settings
from conftest import (
    answer_ids,
    balance_of,
    change_settings,
    make_pick,
    move_lock_time_to_the_past,
    owner_of,
    run_at_the_same_time,
)

# --- Picks ------------------------------------------------------------------


def test_pick_takes_coins_and_updates_answer_totals(make_user, make_room, make_prediction) -> None:
    member = make_user(coins=500)
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)

    make_pick(member, prediction, answer_index=0, amount=120)

    assert balance_of(member) == 380
    first_answer = prediction.answers.get(order=0)
    assert first_answer.total_coins == 120
    assert first_answer.picker_count == 1
    assert CoinLedger.objects.get(user=member, reason="pick").amount == -120


def test_pick_is_rejected_when_it_costs_more_than_the_balance(make_user, make_room, make_prediction) -> None:
    member = make_user(coins=50)
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)

    with pytest.raises(NotEnoughCoinsError):
        make_pick(member, prediction, answer_index=0, amount=51)

    assert balance_of(member) == 50
    assert not Pick.objects.filter(user=member).exists()


def test_pick_is_rejected_after_prediction_locks(make_user, make_room, make_prediction) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)
    move_lock_time_to_the_past(prediction)

    with pytest.raises(PredictionLockedError):
        make_pick(member, prediction, answer_index=0, amount=10)

    assert balance_of(member) == 1_000


def test_lock_now_stops_new_picks(make_user, make_room, make_prediction) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)
    owner = room.memberships.get(role="owner").user

    prediction_services.lock_prediction_now(user=owner, prediction_id=prediction.pk)

    with pytest.raises(PredictionLockedError):
        make_pick(member, prediction, answer_index=0, amount=10)


def test_top_up_adds_to_the_same_pick(make_user, make_room, make_prediction) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)

    make_pick(member, prediction, answer_index=1, amount=30)
    make_pick(member, prediction, answer_index=1, amount=20)

    pick = Pick.objects.get(user=member, prediction=prediction)
    assert pick.amount == 50
    second_answer = prediction.answers.get(order=1)
    assert second_answer.total_coins == 50
    assert second_answer.picker_count == 1


def test_picking_a_second_answer_is_rejected(make_user, make_room, make_prediction) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)
    make_pick(member, prediction, answer_index=0, amount=10)

    with pytest.raises(AlreadyPickedOtherAnswerError):
        make_pick(member, prediction, answer_index=1, amount=10)


def test_top_ups_can_use_the_entire_remaining_balance(make_user, make_room, make_prediction) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)
    make_pick(member, prediction, answer_index=0, amount=60)

    make_pick(member, prediction, answer_index=0, amount=940)
    assert Pick.objects.get(user=member).amount == 1_000
    assert balance_of(member) == 0


def test_new_accounts_can_make_large_picks_and_receive_large_refunds(
    make_user, make_room, make_prediction, api_client
) -> None:
    stake = 2_500_000_000
    member = make_user(coins=stake, account_age_days=1)
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)

    response = api_client(member).post(
        f"/api/predictions/{prediction.pk}/picks",
        {"answer_id": answer_ids(prediction)[0], "amount": stake},
        content_type="application/json",
    )
    assert response.status_code == 200
    assert response.json()["balance"] == 0
    assert response.json()["prediction"]["total_coin_pool"] == stake

    prediction_services.cancel_prediction(user=owner_of(room), prediction_id=prediction.pk)
    assert balance_of(member) == stake
    assert Pick.objects.get(user=member).reward == stake


def test_non_members_cannot_pick_in_a_private_room(make_user, make_room, make_prediction) -> None:
    outsider = make_user()
    room = make_room()
    prediction = make_prediction(room=room)

    with pytest.raises(RoomNotFoundError):
        make_pick(outsider, prediction, answer_index=0, amount=10)


def test_maintenance_mode_pauses_picks_but_resolving_still_works(
    make_user, make_room, make_prediction
) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)
    make_pick(member, prediction, answer_index=0, amount=10)
    owner = room.memberships.get(role="owner").user
    change_settings(maintenance_mode=True)

    with pytest.raises(MaintenanceModeError):
        make_pick(member, prediction, answer_index=0, amount=10)
    prediction_services.resolve_prediction(
        user=owner, prediction_id=prediction.pk, correct_answer_id=answer_ids(prediction)[0]
    )

    assert balance_of(member) == 1_000


# --- Creating ---------------------------------------------------------------


def test_timer_outside_the_settings_is_rejected(make_room, make_prediction) -> None:
    room = make_room()

    with pytest.raises(InvalidPredictionError):
        make_prediction(room=room, timer_seconds=5)
    with pytest.raises(InvalidPredictionError):
        make_prediction(room=room, timer_seconds=get_system_settings().prediction_timer_max_seconds + 1)


def test_answers_must_be_two_to_ten_and_different(make_room, make_prediction) -> None:
    room = make_room()

    with pytest.raises(InvalidPredictionError):
        make_prediction(room=room, answers=("Only one",))
    with pytest.raises(InvalidPredictionError):
        make_prediction(room=room, answers=("Yes", "yes"))
    with pytest.raises(InvalidPredictionError):
        make_prediction(room=room, answers=tuple(f"Answer {number}" for number in range(11)))


def test_flagged_question_in_a_public_room_is_not_saved(make_room, make_prediction, fake_ai) -> None:
    room = make_room(visibility=Room.Visibility.PUBLIC)
    fake_ai({"verdict": "flagged", "reason": "mean"})

    with pytest.raises(ContentFlaggedError):
        make_prediction(room=room, question="Something mean?")

    assert not Prediction.objects.exists()


# --- Who can do what --------------------------------------------------------


def test_members_cannot_create_lock_resolve_or_cancel(make_user, make_room, make_prediction) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)
    first_answer_id = answer_ids(prediction)[0]

    with pytest.raises(NotRoomModError):
        make_prediction(room=room, created_by=member)
    with pytest.raises(NotRoomModError):
        prediction_services.lock_prediction_now(user=member, prediction_id=prediction.pk)
    with pytest.raises(NotRoomModError):
        prediction_services.resolve_prediction(
            user=member, prediction_id=prediction.pk, correct_answer_id=first_answer_id
        )
    with pytest.raises(NotRoomModError):
        prediction_services.cancel_prediction(user=member, prediction_id=prediction.pk)


def test_mods_can_create_and_resolve(make_user, make_room, make_prediction) -> None:
    mod = make_user()
    room = make_room(mods=(mod,))

    prediction = make_prediction(room=room, created_by=mod)
    prediction_services.resolve_prediction(
        user=mod, prediction_id=prediction.pk, correct_answer_id=answer_ids(prediction)[0]
    )

    prediction.refresh_from_db()
    assert prediction.status == Prediction.Status.RESOLVED


# --- Resolve and cancel -----------------------------------------------------


def test_resolve_gives_rewards_that_add_up_to_the_coin_pool(make_user, make_room, make_prediction) -> None:
    first_correct, second_correct, wrong = make_user(), make_user(), make_user()
    room = make_room(members=(first_correct, second_correct, wrong))
    owner = room.memberships.get(role="owner").user
    prediction = make_prediction(room=room)
    make_pick(first_correct, prediction, answer_index=0, amount=7)
    make_pick(second_correct, prediction, answer_index=0, amount=3)
    make_pick(wrong, prediction, answer_index=1, amount=700)

    prediction_services.resolve_prediction(
        user=owner, prediction_id=prediction.pk, correct_answer_id=answer_ids(prediction)[0]
    )

    assert balance_of(first_correct) == 1_000 - 7 + 497
    assert balance_of(second_correct) == 1_000 - 3 + 213
    assert balance_of(wrong) == 1_000 - 700
    rewards_given = CoinLedger.objects.filter(prediction=prediction, reason="reward").aggregate(
        total=Sum("amount")
    )["total"]
    assert rewards_given == 710
    assert Pick.objects.get(user=wrong).reward == 0


def test_resolve_twice_is_rejected_and_rewards_are_given_once(make_user, make_room, make_prediction) -> None:
    winner, loser = make_user(), make_user()
    room = make_room(members=(winner, loser))
    owner = room.memberships.get(role="owner").user
    prediction = make_prediction(room=room)
    make_pick(winner, prediction, answer_index=0, amount=100)
    make_pick(loser, prediction, answer_index=1, amount=100)
    correct_answer_id = answer_ids(prediction)[0]
    prediction_services.resolve_prediction(
        user=owner, prediction_id=prediction.pk, correct_answer_id=correct_answer_id
    )

    with pytest.raises(PredictionAlreadyFinishedError):
        prediction_services.resolve_prediction(
            user=owner, prediction_id=prediction.pk, correct_answer_id=correct_answer_id
        )
    with pytest.raises(PredictionAlreadyFinishedError):
        prediction_services.cancel_prediction(user=owner, prediction_id=prediction.pk)

    assert balance_of(winner) == 1_100
    assert CoinLedger.objects.filter(prediction=prediction, reason="reward").count() == 1


def test_resolving_before_the_timer_ends_locks_first(make_room, make_prediction) -> None:
    room = make_room()
    owner = room.memberships.get(role="owner").user
    prediction = make_prediction(room=room, timer_seconds=3_600)

    prediction_services.resolve_prediction(
        user=owner, prediction_id=prediction.pk, correct_answer_id=answer_ids(prediction)[0]
    )

    prediction.refresh_from_db()
    assert prediction.locks_at <= clock.now()
    assert prediction.resolved_at == prediction.locks_at


@pytest.mark.parametrize("second_answer", [0, 1])
def test_wrong_picks_lose_coins_even_without_a_winner(
    make_user, make_room, make_prediction, api_client, second_answer
) -> None:
    first, second = make_user(), make_user()
    room = make_room(members=(first, second))
    owner = room.memberships.get(role="owner").user
    prediction = make_prediction(room=room, answers=("Red", "Blue", "Green"))
    make_pick(first, prediction, answer_index=0, amount=40)
    make_pick(second, prediction, answer_index=second_answer, amount=60)

    prediction_services.resolve_prediction(
        user=owner, prediction_id=prediction.pk, correct_answer_id=answer_ids(prediction)[2]
    )

    assert balance_of(first) == 960
    assert balance_of(second) == 940
    assert not CoinLedger.objects.filter(prediction=prediction, reason="refund").exists()
    result = api_client(first).get(f"/api/predictions/{prediction.pk}").json()
    assert result["was_refunded"] is False
    assert result["my_pick"]["reward"] == 0


def test_cancel_refunds_every_coin(make_user, make_room, make_prediction) -> None:
    first, second = make_user(), make_user()
    room = make_room(members=(first, second))
    owner = room.memberships.get(role="owner").user
    prediction = make_prediction(room=room)
    make_pick(first, prediction, answer_index=0, amount=40)
    make_pick(first, prediction, answer_index=0, amount=5)
    make_pick(second, prediction, answer_index=1, amount=60)

    prediction_services.cancel_prediction(user=owner, prediction_id=prediction.pk)

    assert balance_of(first) == 1_000
    assert balance_of(second) == 1_000
    prediction.refresh_from_db()
    assert prediction.status == Prediction.Status.CANCELLED
    assert prediction.cancel_reason == Prediction.CancelReason.MOD


def test_pick_after_cancel_is_rejected(make_user, make_room, make_prediction) -> None:
    member = make_user()
    room = make_room(members=(member,))
    owner = room.memberships.get(role="owner").user
    prediction = make_prediction(room=room)
    prediction_services.cancel_prediction(user=owner, prediction_id=prediction.pk)

    with pytest.raises(PredictionNotOpenError):
        make_pick(member, prediction, answer_index=0, amount=10)

    assert balance_of(member) == 1_000


# --- Forgotten predictions --------------------------------------------------


def test_forgotten_prediction_is_refunded_after_the_overdue_days(
    make_user, make_room, make_prediction
) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)
    make_pick(member, prediction, answer_index=0, amount=80)
    overdue_days = get_system_settings().overdue_refund_days

    move_lock_time_to_the_past(prediction, days=overdue_days - 1)
    assert prediction_services.refund_overdue_predictions(room_id=room.pk) == 0
    move_lock_time_to_the_past(prediction, days=overdue_days)
    refunded_count = prediction_services.refund_overdue_predictions(user_id=member.pk)

    assert refunded_count == 1
    assert balance_of(member) == 1_000
    prediction.refresh_from_db()
    assert prediction.cancel_reason == Prediction.CancelReason.OVERDUE
    assert prediction.cancelled_by is None


def test_room_predictions_endpoint_refunds_forgotten_predictions(
    make_user, make_room, make_prediction, api_client
) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)
    make_pick(member, prediction, answer_index=0, amount=80)
    move_lock_time_to_the_past(prediction, days=get_system_settings().overdue_refund_days)

    response = api_client(member).get(f"/api/rooms/{room.pk}/predictions?state=past")

    assert response.status_code == 200
    past_prediction = response.json()["items"][0]
    assert past_prediction["status"] == "cancelled"
    assert past_prediction["was_refunded"] is True
    assert past_prediction["my_pick"]["reward"] == 80


# --- API --------------------------------------------------------------------


def test_pick_endpoint_returns_my_pick_and_new_balance(
    make_user, make_room, make_prediction, api_client
) -> None:
    member = make_user(coins=300)
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)

    response = api_client(member).post(
        f"/api/predictions/{prediction.pk}/picks",
        {"answer_id": answer_ids(prediction)[1], "amount": 25},
        content_type="application/json",
    )

    assert response.status_code == 200
    body = response.json()
    assert body["balance"] == 275
    assert body["prediction"]["my_pick"] == {
        "answer_id": answer_ids(prediction)[1],
        "amount": 25,
        "reward": None,
    }
    assert body["prediction"]["total_coin_pool"] == 25


def test_pick_endpoint_returns_a_clear_error_code(make_user, make_room, make_prediction, api_client) -> None:
    member = make_user(coins=10)
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)

    response = api_client(member).post(
        f"/api/predictions/{prediction.pk}/picks",
        {"answer_id": answer_ids(prediction)[0], "amount": 11},
        content_type="application/json",
    )

    assert response.status_code == 400
    assert response.json()["code"] == "not_enough_coins"


def test_room_predictions_endpoint_searches_questions(
    make_user, make_room, make_prediction, api_client
) -> None:
    member = make_user()
    room = make_room(members=(member,))
    make_prediction(room=room, question="Which snack runs out first?")
    make_prediction(room=room, question="Will the movie start on time?")
    make_prediction(room=room, question="Who brings the SNACKS next week?")

    response = api_client(member).get(f"/api/rooms/{room.pk}/predictions?search=%20snack%20")

    assert response.status_code == 200
    questions = [prediction["question"] for prediction in response.json()["items"]]
    assert questions == ["Who brings the SNACKS next week?", "Which snack runs out first?"]


def test_room_predictions_search_rejects_text_longer_than_a_question(
    make_user, make_room, api_client
) -> None:
    member = make_user()
    room = make_room(members=(member,))
    too_long_search = "a" * 201

    response = api_client(member).get(f"/api/rooms/{room.pk}/predictions?search={too_long_search}")

    assert response.status_code == 422


def test_private_room_predictions_are_not_found_for_outsiders(make_user, make_room, api_client) -> None:
    outsider = make_user()
    room = make_room()

    response = api_client(outsider).get(f"/api/rooms/{room.pk}/predictions")

    assert response.status_code == 404
    assert response.json()["code"] == "room_not_found"


def test_one_prediction_shows_my_pick(make_user, make_room, make_prediction, api_client) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = make_prediction(room=room)
    make_pick(member, prediction, answer_index=0, amount=80)

    response = api_client(member).get(f"/api/predictions/{prediction.pk}")

    assert response.status_code == 200
    assert response.json()["id"] == prediction.pk
    assert response.json()["my_pick"]["amount"] == 80


def test_one_prediction_in_a_private_room_is_not_found_for_outsiders(
    make_user, make_room, make_prediction, api_client
) -> None:
    outsider = make_user()
    prediction = make_prediction(room=make_room())

    response = api_client(outsider).get(f"/api/predictions/{prediction.pk}")

    assert response.status_code == 404
    assert response.json()["code"] == "room_not_found"


def test_one_removed_prediction_is_not_found(make_user, make_room, make_prediction, api_client) -> None:
    member = make_user()
    prediction = make_prediction(room=make_room(members=(member,)))
    Prediction.objects.filter(pk=prediction.pk).update(removed_at=clock.now())

    response = api_client(member).get(f"/api/predictions/{prediction.pk}")

    assert response.status_code == 404
    assert response.json()["code"] == "prediction_not_found"


def test_past_predictions_only_send_the_page_asked_for(
    make_user, make_room, make_prediction, api_client
) -> None:
    member = make_user()
    room = make_room(members=(member,))
    for number in range(5):
        prediction = make_prediction(room=room, question=f"Question number {number}?")
        prediction_services.cancel_prediction(user=owner_of(room), prediction_id=prediction.pk)

    response = api_client(member).get(f"/api/rooms/{room.pk}/predictions?state=past&page=2&page_size=2")

    assert response.status_code == 200
    questions = [prediction["question"] for prediction in response.json()["items"]]
    assert questions == ["Question number 2?", "Question number 1?"]
    assert response.json()["count"] == 5


# --- Two requests at the same time (PostgreSQL only) ------------------------


@pytest.mark.postgres
@pytest.mark.django_db(transaction=True)
def test_two_picks_at_once_cannot_spend_more_than_the_balance(make_user, make_room, make_prediction) -> None:
    member = make_user(coins=100)
    room = make_room(members=(member,))
    first_prediction = make_prediction(room=room)
    second_prediction = make_prediction(room=room, question="Will it snow?")

    results = run_at_the_same_time(
        [
            lambda: make_pick(member, first_prediction, answer_index=0, amount=80),
            lambda: make_pick(member, second_prediction, answer_index=0, amount=80),
        ]
    )

    errors = [result for result in results if isinstance(result, Exception)]
    assert len(errors) == 1
    assert isinstance(errors[0], NotEnoughCoinsError)
    assert balance_of(member) == 20


@pytest.mark.postgres
@pytest.mark.django_db(transaction=True)
def test_pick_during_cancel_is_refunded_or_rejected(make_user, make_room, make_prediction) -> None:
    member = make_user(coins=100)
    room = make_room(members=(member,))
    owner = room.memberships.get(role="owner").user
    prediction = make_prediction(room=room)

    run_at_the_same_time(
        [
            lambda: make_pick(member, prediction, answer_index=0, amount=60),
            lambda: prediction_services.cancel_prediction(user=owner, prediction_id=prediction.pk),
        ]
    )

    assert balance_of(member) == 100

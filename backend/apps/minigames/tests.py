"""Minigame tests: starting, playing, rewards and replays (MINIGAMES.md section 2)."""

from collections.abc import Callable

import pytest
from django.core.management import call_command
from django.db.models import Sum

from apps.accounts.models import User
from apps.minigames import services as minigame_services
from apps.minigames.errors import InvalidMinigameError, MinigameNotFoundError
from apps.minigames.models import MinigameRound
from apps.minigames.pig_fart.game import PIG_FART_KEY
from apps.piggybank.models import CoinLedger, PiggyBank
from apps.predictions import services as prediction_services
from apps.predictions.errors import InvalidPredictionError, ResultFromMinigameError
from apps.predictions.models import Prediction
from apps.realtime import broadcast
from apps.rooms.errors import NotRoomModError
from apps.rooms.models import Room
from apps.sitesettings.services import get_system_settings
from conftest import answer_ids, balance_of, make_pick, move_lock_time_to_the_past, owner_of

PIG_RACE = "pig_race"
PIG_SPLASH = "pig_splash"


@pytest.fixture
def start_pig_race() -> Callable[..., Prediction]:
    """Start a pig race in a room, by the room owner unless `started_by` is given."""

    def start(
        *,
        room: Room,
        started_by: User | None = None,
        pig_count: int = 4,
        timer_seconds: int = 3_600,
    ) -> Prediction:
        return minigame_services.start_minigame(
            user=started_by or owner_of(room),
            room_id=room.pk,
            game_key=PIG_RACE,
            entrant_count=pig_count,
            timer_seconds=timer_seconds,
        )

    return start


def total_coins_of(users: list[User]) -> int:
    totals = PiggyBank.objects.filter(user__in=users).aggregate(total=Sum("balance"))
    return totals["total"] or 0


# --- Starting ---------------------------------------------------------------


def test_mod_starts_a_pig_race_with_one_answer_per_pig(make_user, make_room, start_pig_race) -> None:
    mod = make_user()
    room = make_room(mods=(mod,))

    prediction = start_pig_race(room=room, started_by=mod, pig_count=5)

    assert prediction.kind == Prediction.Kind.MINIGAME
    assert prediction.question == "Which pig crosses the finish line first?"
    assert prediction.answers.count() == 5
    minigame_round = MinigameRound.objects.get(prediction=prediction)
    assert minigame_round.game == PIG_RACE
    assert len(minigame_round.entrants) == 5
    assert minigame_round.seed == ""
    assert not minigame_round.is_played


def test_members_cannot_start_a_minigame(make_user, make_room, start_pig_race) -> None:
    member = make_user()
    room = make_room(members=(member,))

    with pytest.raises(NotRoomModError):
        start_pig_race(room=room, started_by=member)

    assert not Prediction.objects.filter(room=room).exists()


def test_pig_count_outside_the_pig_race_limits_is_rejected(make_room, start_pig_race) -> None:
    room = make_room()

    with pytest.raises(InvalidMinigameError):
        start_pig_race(room=room, pig_count=7)


def test_unknown_minigame_is_rejected(make_room) -> None:
    room = make_room()

    with pytest.raises(MinigameNotFoundError):
        minigame_services.start_minigame(
            user=owner_of(room), room_id=room.pk, game_key="horse_race", entrant_count=4, timer_seconds=60
        )


def test_minigame_timer_follows_the_prediction_timer_limits(make_room, start_pig_race) -> None:
    room = make_room()

    with pytest.raises(InvalidPredictionError):
        start_pig_race(room=room, timer_seconds=5)


# --- Playing ----------------------------------------------------------------


def test_round_is_not_played_while_picks_are_open(make_room, start_pig_race) -> None:
    room = make_room()
    start_pig_race(room=room)

    played_count = minigame_services.play_due_rounds(room_id=room.pk)

    assert played_count == 0


def test_round_is_played_after_picks_close_and_first_place_is_the_correct_answer(
    make_user, make_room, start_pig_race
) -> None:
    room = make_room()
    prediction = start_pig_race(room=room)
    move_lock_time_to_the_past(prediction)

    played_count = minigame_services.play_due_rounds(room_id=room.pk)

    assert played_count == 1
    prediction.refresh_from_db()
    minigame_round = MinigameRound.objects.get(prediction=prediction)
    first_place_order = minigame_round.outcome["finish_order"][0]
    assert prediction.status == Prediction.Status.RESOLVED
    assert prediction.correct_answer.order == first_place_order
    assert prediction.resolved_by is None
    assert minigame_round.seed != ""


def test_the_pig_that_overflows_its_glass_is_the_correct_answer(make_user, make_room) -> None:
    pickers = [make_user(coins=500) for _number in range(3)]
    room = make_room(members=tuple(pickers))
    prediction = minigame_services.start_minigame(
        user=owner_of(room), room_id=room.pk, game_key=PIG_SPLASH, entrant_count=3, timer_seconds=3_600
    )
    for pig_index, picker in enumerate(pickers):
        make_pick(picker, prediction, answer_index=pig_index, amount=100)
    move_lock_time_to_the_past(prediction)

    minigame_services.play_due_rounds(room_id=room.pk)

    prediction.refresh_from_db()
    outcome = MinigameRound.objects.get(prediction=prediction).outcome
    assert prediction.status == Prediction.Status.RESOLVED
    assert prediction.correct_answer.order == outcome["overflow_pig_index"]
    assert balance_of(pickers[prediction.correct_answer.order]) == 400 + 300
    assert total_coins_of(pickers) == 3 * 500


def test_rewards_move_coins_between_players_without_making_new_ones(
    make_user, make_room, start_pig_race
) -> None:
    pickers = [make_user(coins=500) for _number in range(4)]
    room = make_room(members=tuple(pickers))
    prediction = start_pig_race(room=room, pig_count=4)
    for pig_index, picker in enumerate(pickers):
        make_pick(picker, prediction, answer_index=pig_index, amount=100)
    move_lock_time_to_the_past(prediction)

    minigame_services.play_due_rounds(room_id=room.pk)

    prediction.refresh_from_db()
    correct_picker = pickers[prediction.correct_answer.order]
    assert balance_of(correct_picker) == 400 + 400
    assert total_coins_of(pickers) == 4 * 500
    assert CoinLedger.objects.get(user=correct_picker, reason="reward").amount == 400


def test_a_round_is_played_only_once(make_room, start_pig_race) -> None:
    room = make_room()
    prediction = start_pig_race(room=room)
    move_lock_time_to_the_past(prediction)
    round_id = MinigameRound.objects.get(prediction=prediction).pk
    minigame_services.play_round(round_id)
    first_outcome = MinigameRound.objects.get(pk=round_id).outcome

    played_again = minigame_services.play_round(round_id)

    assert played_again is False
    assert MinigameRound.objects.get(pk=round_id).outcome == first_outcome


def test_the_result_event_says_it_came_from_a_minigame(make_room, start_pig_race, monkeypatch) -> None:
    sent_events: list[tuple[str, dict]] = []

    def remember_event(room_id: int, event_type: str, data: dict) -> None:
        sent_events.append((event_type, data))

    monkeypatch.setattr(broadcast, "send_room_event_after_commit", remember_event)
    room = make_room()
    prediction = start_pig_race(room=room)
    move_lock_time_to_the_past(prediction)

    minigame_services.play_due_rounds(room_id=room.pk)

    resolved_events = [data for event_type, data in sent_events if event_type == "prediction_resolved"]
    assert len(resolved_events) == 1
    assert resolved_events[0]["prediction_id"] == prediction.pk
    assert resolved_events[0]["kind"] == "minigame"


def test_a_mod_cannot_give_a_minigame_result_by_hand(make_room, start_pig_race) -> None:
    room = make_room()
    prediction = start_pig_race(room=room)

    with pytest.raises(ResultFromMinigameError):
        prediction_services.resolve_prediction(
            user=owner_of(room), prediction_id=prediction.pk, correct_answer_id=answer_ids(prediction)[0]
        )


def test_a_cancelled_round_refunds_everyone_and_is_never_played(make_user, make_room, start_pig_race) -> None:
    member = make_user(coins=300)
    room = make_room(members=(member,))
    prediction = start_pig_race(room=room)
    make_pick(member, prediction, answer_index=0, amount=120)

    prediction_services.cancel_prediction(user=owner_of(room), prediction_id=prediction.pk)
    move_lock_time_to_the_past(prediction)
    played_count = minigame_services.play_due_rounds(room_id=room.pk)

    assert played_count == 0
    assert balance_of(member) == 300


def test_due_rounds_with_my_picks_are_played_when_i_look(make_user, make_room, start_pig_race) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = start_pig_race(room=room)
    make_pick(member, prediction, answer_index=1, amount=10)
    move_lock_time_to_the_past(prediction)

    played_count = minigame_services.play_due_rounds(user_id=member.pk)

    assert played_count == 1


def test_refund_command_plays_overdue_minigames_and_refunds_questions(
    make_room, make_prediction, start_pig_race
) -> None:
    room = make_room()
    race = start_pig_race(room=room)
    question = make_prediction(room=room)
    overdue_days = get_system_settings().overdue_refund_days
    move_lock_time_to_the_past(race, days=overdue_days)
    move_lock_time_to_the_past(question, days=overdue_days)

    call_command("refund_overdue_predictions")

    race.refresh_from_db()
    question.refresh_from_db()
    assert race.minigame_round.is_played
    assert race.status == Prediction.Status.RESOLVED
    assert question.cancel_reason == Prediction.CancelReason.OVERDUE


# --- API --------------------------------------------------------------------


def test_list_minigames_endpoint_shows_every_minigame(make_user, api_client) -> None:
    player = make_user()

    response = api_client(player).get("/api/minigames")

    assert response.status_code == 200
    minigames = response.json()
    assert [minigame["key"] for minigame in minigames] == [PIG_RACE, PIG_SPLASH, PIG_FART_KEY]
    for minigame in minigames:
        assert minigame["min_entrants"] == 2
        assert minigame["max_entrants"] == (8 if minigame["key"] == PIG_FART_KEY else 6)


def test_start_minigame_endpoint_returns_the_new_prediction(make_room, api_client) -> None:
    room = make_room()

    response = api_client(owner_of(room)).post(
        f"/api/rooms/{room.pk}/minigames",
        {"game": PIG_RACE, "entrant_count": 3, "timer_seconds": 120},
        content_type="application/json",
    )

    assert response.status_code == 200
    body = response.json()
    assert body["kind"] == "minigame"
    assert len(body["answers"]) == 3
    assert body["minigame"]["game"] == PIG_RACE
    assert body["minigame"]["is_played"] is False
    first_pig = body["minigame"]["entrants"][0]
    assert first_pig["answer_id"] == body["answers"][0]["id"]


def test_start_minigame_endpoint_is_refused_for_members(make_user, make_room, api_client) -> None:
    member = make_user()
    room = make_room(members=(member,))

    response = api_client(member).post(
        f"/api/rooms/{room.pk}/minigames",
        {"game": PIG_RACE, "entrant_count": 3, "timer_seconds": 120},
        content_type="application/json",
    )

    assert response.status_code == 403
    assert response.json()["code"] == "not_room_mod"


def test_open_round_hides_each_pigs_temper(make_user, make_room, start_pig_race, api_client) -> None:
    member = make_user()
    room = make_room(members=(member,))
    start_pig_race(room=room)

    response = api_client(member).get(f"/api/rooms/{room.pk}/predictions?state=active")

    pig_traits = response.json()["items"][0]["minigame"]["entrants"][0]["traits"]
    assert "leg_length" in pig_traits
    assert "energy" not in pig_traits
    assert "focus" not in pig_traits


def test_room_predictions_endpoint_plays_due_rounds(make_user, make_room, start_pig_race, api_client) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = start_pig_race(room=room)
    move_lock_time_to_the_past(prediction)

    response = api_client(member).get(f"/api/rooms/{room.pk}/predictions?state=past")

    played_prediction = response.json()["items"][0]
    assert played_prediction["status"] == "resolved"
    assert played_prediction["minigame"]["is_played"] is True
    assert "energy" in played_prediction["minigame"]["entrants"][0]["traits"]


def test_replay_endpoint_returns_the_race_once_it_is_played(
    make_user, make_room, start_pig_race, api_client
) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = start_pig_race(room=room)
    move_lock_time_to_the_past(prediction)
    minigame_services.play_due_rounds(room_id=room.pk)

    response = api_client(member).get(f"/api/predictions/{prediction.pk}/replay")

    assert response.status_code == 200
    outcome = response.json()["outcome"]
    assert len(outcome["finish_order"]) == 4
    assert outcome["frames"][0] == [0, 0, 0, 0]
    finished_prediction = response.json()["prediction"]
    assert finished_prediction["status"] == "resolved"
    assert "energy" in finished_prediction["minigame"]["entrants"][0]["traits"]


def test_replay_endpoint_says_not_played_before_the_race(
    make_user, make_room, start_pig_race, api_client
) -> None:
    member = make_user()
    room = make_room(members=(member,))
    prediction = start_pig_race(room=room)

    response = api_client(member).get(f"/api/predictions/{prediction.pk}/replay")

    assert response.status_code == 409
    assert response.json()["code"] == "minigame_not_played"


def test_replay_of_a_private_room_is_not_found_for_outsiders(
    make_user, make_room, start_pig_race, api_client
) -> None:
    outsider = make_user()
    room = make_room()
    prediction = start_pig_race(room=room)
    move_lock_time_to_the_past(prediction)
    minigame_services.play_due_rounds(room_id=room.pk)

    response = api_client(outsider).get(f"/api/predictions/{prediction.pk}/replay")

    assert response.status_code == 404
    assert response.json()["code"] == "room_not_found"


def test_question_predictions_say_their_kind_and_have_no_minigame(
    make_user, make_room, make_prediction, api_client
) -> None:
    member = make_user()
    room = make_room(members=(member,))
    make_prediction(room=room)

    response = api_client(member).get(f"/api/rooms/{room.pk}/predictions?state=active")

    prediction = response.json()["items"][0]
    assert prediction["kind"] == "question"
    assert prediction["minigame"] is None

"""Pig Fart uses the standard coin pool and exposes only the current turn."""

from dataclasses import replace
from datetime import UTC, datetime
from random import Random

import pytest

from apps.minigames import services
from apps.minigames.errors import InvalidMinigameError
from apps.minigames.pig_fart import live_round
from apps.minigames.pig_fart.game import PIG_FART_KEY
from apps.minigames.pig_fart.runner import advance_pig_fart_rounds
from apps.minigames.pig_fart.turns import IDLE_TIMEOUT, feed_pig, start_turns
from apps.predictions.errors import InvalidPickAmountError
from apps.predictions.models import Prediction
from conftest import balance_of, make_pick, move_lock_time_to_the_past, owner_of


def test_turns_rotate_after_each_feeding_and_keep_the_hidden_limit() -> None:
    now = datetime(2026, 12, 12, tzinfo=UTC)
    randomizer = Random(82)
    turn = start_turns([1, 2, 3], now, randomizer)
    order = turn.remaining_players
    assert 8 <= turn.feeds_until_fart <= 16
    assert turn.next_automatic_feed_at == now + IDLE_TIMEOUT
    turn = replace(turn, feeds_until_fart=4)

    for count, player_id in enumerate(order, start=1):
        assert turn.current_player_id == player_id
        turn = feed_pig(turn, now, randomizer, is_automatic=True)
        assert turn.feed_count == count
        assert turn.next_automatic_feed_at == now + IDLE_TIMEOUT

    assert turn.current_player_id == order[0]
    turn = feed_pig(turn, now, randomizer)
    assert turn.safe_players == (order[0],)
    assert turn.current_player_id == order[1]


def test_solo_player_can_play_until_the_first_fart_and_get_their_stake_back(make_user, make_room) -> None:
    player = make_user(coins=50)
    room = make_room(members=(player,))
    prediction = services.start_minigame(
        user=owner_of(room), room_id=room.pk, game_key=PIG_FART_KEY, entrant_count=2, timer_seconds=60
    )
    make_pick(player, prediction, answer_index=0, amount=20)
    with pytest.raises(InvalidPickAmountError, match="already joined"):
        make_pick(player, prediction, answer_index=0, amount=20)

    move_lock_time_to_the_past(prediction)
    services.play_due_rounds(room_id=room.pk)
    round = live_round.find_visible_round(player, prediction.pk, False)
    assert live_round.public_state(round)["current_player_id"] == player.pk
    assert balance_of(player) == 30

    for feed_count in range(live_round.read_turn(round).feeds_until_fart):
        assert live_round.public_state(round)["status"] == "playing"
        round = live_round.manual_feed(player, round, feed_count)

    assert round.is_played
    assert live_round.public_state(round)["places"] == [player.pk]
    assert balance_of(player) == 50
    assert not services.play_round(round.pk)
    assert balance_of(player) == 50


def test_empty_pig_fart_lobby_is_cancelled(make_room) -> None:
    room = make_room()
    prediction = services.start_minigame(
        user=owner_of(room), room_id=room.pk, game_key=PIG_FART_KEY, entrant_count=2, timer_seconds=60
    )
    move_lock_time_to_the_past(prediction)
    services.play_due_rounds(room_id=room.pk)
    prediction.refresh_from_db()

    assert prediction.cancel_reason == Prediction.CancelReason.NOT_ENOUGH_PLAYERS


def test_first_fart_wins_the_pool_after_live_play(make_user, make_room, api_client, monkeypatch) -> None:
    players = [make_user(coins=150) for _ in range(4)]
    room = make_room(members=tuple(players))
    prediction = services.start_minigame(
        user=owner_of(room), room_id=room.pk, game_key=PIG_FART_KEY, entrant_count=3, timer_seconds=60
    )
    for player in players[:3]:
        make_pick(player, prediction, answer_index=0, amount=20)
    with pytest.raises(InvalidPickAmountError, match="full"):
        make_pick(players[3], prediction, answer_index=0, amount=20)

    move_lock_time_to_the_past(prediction)
    round = live_round.find_visible_round(players[0], prediction.pk, False)
    path = f"/api/predictions/{prediction.pk}/pig-fart"
    response = api_client(players[0]).get(path)
    assert response.status_code == 200
    public = response.json()
    assert public["status"] == "playing"
    assert "feeds_until_fart" not in public
    actor = next(player for player in players if player.pk == public["current_player_id"])
    outsider = players[3]
    with pytest.raises(InvalidMinigameError, match="another player's turn"):
        live_round.manual_feed(outsider, round, 0)
    response = api_client(actor).post(f"{path}/feed", {"feed_count": 0}, content_type="application/json")
    assert response.status_code == 200
    assert response.json()["feed_count"] == 1
    assert response.json()["current_player_id"] != actor.pk
    with pytest.raises(InvalidMinigameError, match="already served"):
        live_round.manual_feed(actor, round, 0)

    round.refresh_from_db()
    for _ in range(65):
        if round.is_played:
            break
        now = live_round.read_turn(round).next_automatic_feed_at
        monkeypatch.setattr(live_round.clock, "now", lambda tap_time=now: tap_time)
        advance_pig_fart_rounds()
        round = live_round.find_visible_round(players[0], prediction.pk, False)

    assert round.is_played
    result = live_round.public_state(round)
    winner = result["places"][0]
    assert set(result["places"]) == {player.pk for player in players[:3]}
    for player in players[:3]:
        assert balance_of(player) == (190 if player.pk == winner else 130)
    assert not services.play_round(round.pk)

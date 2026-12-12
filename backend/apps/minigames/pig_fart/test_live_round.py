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
from apps.minigames.pig_fart.turns import AUTOMATIC_TAP_INTERVAL, IDLE_TIMEOUT, start_turns, tap_pig
from apps.predictions.errors import InvalidPickAmountError
from apps.predictions.models import Prediction
from conftest import balance_of, make_pick, move_lock_time_to_the_past, owner_of


def test_turns_keep_their_order_use_all_taps_and_keep_the_hidden_limit() -> None:
    now = datetime(2026, 12, 12, tzinfo=UTC)
    randomizer = Random(82)
    turn = start_turns([1, 2, 3], now, randomizer)
    order = turn.remaining_players
    assert 10 <= turn.taps_until_fart <= 30
    assert turn.next_automatic_tap_at == now + IDLE_TIMEOUT
    assert 1 <= turn.dice_roll <= 6
    turn = replace(turn, taps_until_fart=30)

    turn_players = []
    for _ in range(3):
        turn_players.append(turn.current_player_id)
        roll = turn.dice_roll
        for _ in range(roll - 1):
            assert turn.current_player_id == turn_players[-1]
            turn = tap_pig(turn, now, randomizer, is_automatic=True)
            assert turn.next_automatic_tap_at == now + AUTOMATIC_TAP_INTERVAL
        turn = tap_pig(turn, now, randomizer, is_automatic=True)
        assert turn.next_automatic_tap_at == now + IDLE_TIMEOUT

    assert turn_players == list(order)
    assert turn.current_player_id == order[0]


def test_lobby_assigns_one_slot_per_member_and_refunds_an_underfilled_game(make_user, make_room) -> None:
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
    prediction.refresh_from_db()

    assert prediction.cancel_reason == Prediction.CancelReason.NOT_ENOUGH_PLAYERS
    assert balance_of(player) == 50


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
    assert "taps_until_fart" not in public
    actor = next(player for player in players if player.pk == public["current_player_id"])
    outsider = players[3]
    with pytest.raises(InvalidMinigameError, match="another player's turn"):
        live_round.manual_tap(outsider, round, 0)
    response = api_client(actor).post(f"{path}/tap", {"tap_count": 0}, content_type="application/json")
    assert response.status_code == 200
    assert response.json()["tap_count"] == 1
    with pytest.raises(InvalidMinigameError, match="already played"):
        live_round.manual_tap(actor, round, 0)

    round.refresh_from_db()
    for _ in range(65):
        if round.is_played:
            break
        now = live_round.read_turn(round).next_automatic_tap_at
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

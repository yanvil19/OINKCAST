"""Persist one tap at a time and resolve Pig Fart through the prediction coin pool."""

from dataclasses import asdict
from datetime import datetime
from random import Random
from typing import Any

from django.db import transaction

from apps.accounts.models import User
from apps.common import clock
from apps.minigames.errors import InvalidMinigameError, MinigameRoundNotFoundError
from apps.minigames.models import MinigameRound
from apps.minigames.pig_fart.game import PIG_FART_KEY
from apps.minigames.pig_fart.turns import MIN_PLAYERS, PigFartTurn, start_turns, tap_pig
from apps.piggybank import services as piggybank_services
from apps.predictions import services as prediction_services
from apps.predictions.models import Pick, Prediction
from apps.rooms.errors import RoomNotFoundError
from apps.rooms.models import Room
from apps.rooms.permissions import Role, can_view_room, require_room_role


def find_visible_round(user: User, prediction_id: int, viewer_is_admin: bool) -> MinigameRound:
    """Find a round with the same visibility rules as its prediction."""
    round = (
        MinigameRound.objects.select_related("prediction__room")
        .filter(game=PIG_FART_KEY, prediction_id=prediction_id, prediction__removed_at__isnull=True)
        .first()
    )
    if round is None:
        raise MinigameRoundNotFoundError()
    if not can_view_room(user, round.prediction.room, viewer_is_admin=viewer_is_admin):
        raise RoomNotFoundError()
    return round


def read_turn(round: MinigameRound) -> PigFartTurn:
    stored = round.outcome["turn"]
    return PigFartTurn(
        **{
            **stored,
            "remaining_players": tuple(stored["remaining_players"]),
            "safe_players": tuple(stored["safe_players"]),
            "next_automatic_tap_at": datetime.fromisoformat(stored["next_automatic_tap_at"]),
        }
    )


def is_advance_due(round: MinigameRound) -> bool:
    """Keep ordinary live-state polls read-only until there's work to do."""
    now = clock.now()
    if round.prediction.status != Prediction.Status.OPEN or now < round.prediction.locks_at:
        return False
    return not round.seed or now >= read_turn(round).next_automatic_tap_at


def save_turn(round: MinigameRound, turn: PigFartTurn) -> None:
    stored = asdict(turn)
    stored["next_automatic_tap_at"] = turn.next_automatic_tap_at.isoformat()
    round.outcome["turn"] = stored
    round.save(update_fields=["seed", "outcome"])


def advance_due_round(round: MinigameRound, prediction: Prediction, room: Room, seed: str) -> bool:
    """Under the prediction and room locks, start the game or perform its next due tap."""
    now = clock.now()
    if not round.seed:
        picks = list(prediction.picks.select_related("user").order_by("id"))
        if len(picks) < MIN_PLAYERS:
            refunds = prediction_services.cancel_locked_prediction(
                prediction, cancelled_by=None, cancel_reason=Prediction.CancelReason.NOT_ENOUGH_PLAYERS
            )
            piggybank_services.give_back_coins(refunds)
            prediction_services.send_prediction_cancelled_event(prediction)
            return False
        round.seed = seed
        round.outcome = {"players": {str(pick.user_id): pick.user.username for pick in picks}}
        save_turn(round, start_turns([pick.user_id for pick in picks], now, Random(seed)))
        return False

    turn = read_turn(round)
    if now < turn.next_automatic_tap_at:
        return False
    return record_tap(round, prediction, room, turn, now, is_automatic=True)


def manual_tap(user: User, visible_round: MinigameRound, expected_tap_count: int) -> MinigameRound:
    """Apply a tap from the current player, once, while they control their turn."""
    with transaction.atomic():
        prediction = prediction_services.lock_prediction(visible_round.prediction_id)
        room = prediction_services.lock_room_of_prediction(prediction)
        require_room_role(user, room, Role.MEMBER)
        round = MinigameRound.objects.get(pk=visible_round.pk)
        if prediction.status != Prediction.Status.OPEN or not round.seed:
            raise InvalidMinigameError("This game isn't taking taps.")
        turn = read_turn(round)
        now = clock.now()
        if turn.tap_count != expected_tap_count:
            raise InvalidMinigameError("This tap was already played.")
        if turn.current_player_id != user.pk:
            raise InvalidMinigameError("It's another player's turn.")
        if now >= turn.next_automatic_tap_at:
            raise InvalidMinigameError("Piggy is finishing this turn automatically.")
        record_tap(round, prediction, room, turn, now, is_automatic=False)
        round.prediction = prediction
        return round


def record_tap(
    round: MinigameRound,
    prediction: Prediction,
    room: Room,
    turn: PigFartTurn,
    now: datetime,
    *,
    is_automatic: bool,
) -> bool:
    """Save a tap, settling the pool only when the final place is decided."""
    randomizer = Random(f"{round.seed}:{turn.tap_count}")
    updated = tap_pig(turn, now, randomizer, is_automatic=is_automatic)
    if updated.current_player_id is not None:
        save_turn(round, updated)
        return False

    # Each player has their own prediction answer, so only the first safe player wins the pool.
    winner = Pick.objects.select_related("answer").get(prediction=prediction, user_id=updated.safe_players[0])
    round.outcome = {
        "players": round.outcome["players"],
        "places": [*updated.safe_players, *updated.remaining_players],
        "tap_count": updated.tap_count,
    }
    round.played_at = now
    round.save(update_fields=["outcome", "played_at"])
    prediction_services.resolve_locked_prediction(
        prediction=prediction, room=room, correct_answer=winner.answer, resolved_by=None
    )
    return True


def public_state(round: MinigameRound) -> dict[str, Any]:
    """A viewer can see the roll and taps left in this turn, never the fart threshold."""
    now = clock.now()
    prediction = round.prediction
    if round.is_played:
        return {"status": "finished", "server_time": now, **round.outcome}
    if prediction.status != Prediction.Status.OPEN:
        return {"status": "cancelled", "server_time": now}
    if not round.seed:
        return {"status": "waiting", "server_time": now}
    turn = read_turn(round)
    return {
        "status": "playing",
        "server_time": now,
        "players": round.outcome["players"],
        "current_player_id": turn.current_player_id,
        "safe_players": turn.safe_players,
        "dice_roll": turn.dice_roll,
        "taps_left": turn.taps_left,
        "tap_count": turn.tap_count,
        "next_automatic_tap_at": turn.next_automatic_tap_at,
        "is_automatic": turn.is_automatic,
    }

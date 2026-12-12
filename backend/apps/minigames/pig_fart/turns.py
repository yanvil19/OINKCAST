"""Server-side turn order, dice rolls, and hidden fart thresholds."""

from dataclasses import dataclass, replace
from datetime import datetime, timedelta
from random import Random

MIN_PLAYERS = 2
MAX_PLAYERS = 8
MIN_TAPS_TO_FART = 10
MAX_TAPS_TO_FART = 30
DIE_SIDES = 6
IDLE_TIMEOUT = timedelta(seconds=10)
AUTOMATIC_TAP_INTERVAL = timedelta(milliseconds=500)


@dataclass(frozen=True)
class PigFartTurn:
    """Live state. The server keeps taps_until_fart private."""

    remaining_players: tuple[int, ...]
    safe_players: tuple[int, ...]
    current_index: int
    dice_roll: int
    taps_left: int
    taps_until_fart: int
    tap_count: int
    next_automatic_tap_at: datetime
    is_automatic: bool = False

    @property
    def current_player_id(self) -> int | None:
        if len(self.remaining_players) == 1:
            return None
        return self.remaining_players[self.current_index]


def start_turns(player_ids: list[int], now: datetime, randomizer: Random) -> PigFartTurn:
    """Shuffle once and give the first player their roll."""
    if not MIN_PLAYERS <= len(player_ids) <= MAX_PLAYERS or len(set(player_ids)) != len(player_ids):
        raise ValueError("Pig Fart needs 2 to 8 distinct players.")
    order = list(player_ids)
    randomizer.shuffle(order)
    dice_roll = randomizer.randint(1, DIE_SIDES)
    return PigFartTurn(
        remaining_players=tuple(order),
        safe_players=(),
        current_index=0,
        dice_roll=dice_roll,
        taps_left=dice_roll,
        taps_until_fart=randomizer.randint(MIN_TAPS_TO_FART, MAX_TAPS_TO_FART),
        tap_count=0,
        next_automatic_tap_at=now + IDLE_TIMEOUT,
    )


def tap_pig(
    turn: PigFartTurn, now: datetime, randomizer: Random, *, is_automatic: bool = False
) -> PigFartTurn:
    """Use one tap, then keep the turn, pass it, or mark its player safe."""
    player_id = turn.current_player_id
    if player_id is None:
        raise ValueError("This game is finished.")

    if turn.taps_until_fart == 1:
        remaining = (
            turn.remaining_players[: turn.current_index] + turn.remaining_players[turn.current_index + 1 :]
        )
        safe_players = (*turn.safe_players, player_id)
        if len(remaining) == 1:
            return replace(
                turn,
                remaining_players=remaining,
                safe_players=safe_players,
                dice_roll=0,
                taps_left=0,
                taps_until_fart=0,
                tap_count=turn.tap_count + 1,
                is_automatic=False,
            )
        # Removing the current player shifts the next player into their place.
        return next_turn(
            replace(
                turn,
                remaining_players=remaining,
                safe_players=safe_players,
                taps_until_fart=randomizer.randint(MIN_TAPS_TO_FART, MAX_TAPS_TO_FART),
            ),
            turn.current_index,
            now,
            randomizer,
        )

    turn = replace(turn, taps_until_fart=turn.taps_until_fart - 1)
    if turn.taps_left == 1:
        return next_turn(turn, turn.current_index + 1, now, randomizer)

    delay = AUTOMATIC_TAP_INTERVAL if is_automatic else IDLE_TIMEOUT
    return replace(
        turn,
        taps_left=turn.taps_left - 1,
        tap_count=turn.tap_count + 1,
        next_automatic_tap_at=now + delay,
        is_automatic=is_automatic,
    )


def next_turn(turn: PigFartTurn, index: int, now: datetime, randomizer: Random) -> PigFartTurn:
    """Advance in the original circular order and reset the inactivity clock."""
    dice_roll = randomizer.randint(1, DIE_SIDES)
    return replace(
        turn,
        current_index=index % len(turn.remaining_players),
        dice_roll=dice_roll,
        taps_left=dice_roll,
        tap_count=turn.tap_count + 1,
        next_automatic_tap_at=now + IDLE_TIMEOUT,
        is_automatic=False,
    )

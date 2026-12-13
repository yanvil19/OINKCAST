"""Server-side feeding order and hidden fart thresholds."""

from dataclasses import dataclass, replace
from datetime import datetime, timedelta
from random import Random

MIN_PLAYERS = 1
MAX_PLAYERS = 8
MIN_FEEDS_TO_FART = 8
MAX_FEEDS_TO_FART = 16
IDLE_TIMEOUT = timedelta(seconds=10)


@dataclass(frozen=True)
class PigFartTurn:
    remaining_players: tuple[int, ...]
    safe_players: tuple[int, ...]
    current_index: int
    feeds_until_fart: int
    feed_count: int
    next_automatic_feed_at: datetime
    is_automatic: bool = False

    @property
    def current_player_id(self) -> int | None:
        if not self.remaining_players or (len(self.remaining_players) == 1 and self.safe_players):
            return None
        return self.remaining_players[self.current_index]


def start_turns(player_ids: list[int], now: datetime, randomizer: Random) -> PigFartTurn:
    if not MIN_PLAYERS <= len(player_ids) <= MAX_PLAYERS or len(set(player_ids)) != len(player_ids):
        raise ValueError("Pig Fart needs 1 to 8 distinct players.")
    order = list(player_ids)
    randomizer.shuffle(order)
    return PigFartTurn(
        remaining_players=tuple(order),
        safe_players=(),
        current_index=0,
        feeds_until_fart=roll_appetite(randomizer),
        feed_count=0,
        next_automatic_feed_at=now + IDLE_TIMEOUT,
    )


def roll_appetite(randomizer: Random) -> int:
    return randomizer.randint(MIN_FEEDS_TO_FART, MAX_FEEDS_TO_FART)


def feed_pig(
    turn: PigFartTurn, now: datetime, randomizer: Random, *, is_automatic: bool = False
) -> PigFartTurn:
    """Consume one food and pass play to the next player still in the round."""
    player_id = turn.current_player_id
    if player_id is None:
        raise ValueError("This game is finished.")

    updated = replace(
        turn,
        feeds_until_fart=turn.feeds_until_fart - 1,
        feed_count=turn.feed_count + 1,
        next_automatic_feed_at=now + IDLE_TIMEOUT,
        is_automatic=is_automatic,
    )
    if updated.feeds_until_fart > 0:
        return replace(updated, current_index=(turn.current_index + 1) % len(turn.remaining_players))

    remaining = turn.remaining_players[: turn.current_index] + turn.remaining_players[turn.current_index + 1 :]
    return replace(
        updated,
        remaining_players=remaining,
        safe_players=(*turn.safe_players, player_id),
        current_index=turn.current_index % len(remaining) if remaining else 0,
        feeds_until_fart=roll_appetite(randomizer) if len(remaining) > 1 else 0,
    )

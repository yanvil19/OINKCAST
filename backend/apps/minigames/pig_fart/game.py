"""Pig Fart uses one prediction answer per limited player slot."""

from typing import Any

from apps.minigames.minigame import Lineup, Minigame, PlayedRound
from apps.minigames.pig_fart.turns import MAX_PLAYERS, MIN_PLAYERS

PIG_FART_KEY = "pig_fart"


class PigFart(Minigame):
    key = PIG_FART_KEY
    name = "Pig Fart"
    question = "Pig Fart"
    description = "Join with coins, roll for taps, and try to be the first to make the pig fart."
    rules = (
        "The first player to make the pig fart gets the coin pool. "
        "Play continues until one player is left. Two players are needed to start."
    )
    min_entrants = MIN_PLAYERS
    max_entrants = MAX_PLAYERS
    default_entrants = 4

    def make_lineup(self, entrant_count: int) -> Lineup:
        return Lineup(
            entrant_names=[f"Player slot {index + 1}" for index in range(entrant_count)],
            entrants=[{} for _ in range(entrant_count)],
        )

    def play(self, entrants: list[dict[str, Any]], seed: str) -> PlayedRound:
        raise RuntimeError("Pig Fart plays one tap at a time.")

    def describe_entrant(self, entrant: dict[str, Any], *, is_played: bool) -> dict[str, str]:
        return {}

"""Pig Fart uses one prediction answer per limited player slot."""

from typing import Any

from apps.minigames.minigame import Lineup, Minigame, PlayedRound
from apps.minigames.pig_fart.turns import MAX_PLAYERS

PIG_FART_KEY = "pig_fart"


class PigFart(Minigame):
    key = PIG_FART_KEY
    name = "Pig Fart"
    question = "Pig Fart"
    description = "Take turns feeding the pig. The first player to make it fart wins."
    rules = (
        "Drag one food to the pig on your turn. The first player to make it fart gets the coin pool. "
        "In multiplayer, play continues until one player is left. "
        "A solo player plays until the pig farts and gets their stake back. "
        "If a turn expires, the pig is fed automatically."
    )
    min_entrants = 2  # Lobby capacity can be higher than the number of players who join.
    max_entrants = MAX_PLAYERS
    default_entrants = 4

    def make_lineup(self, entrant_count: int) -> Lineup:
        return Lineup(
            entrant_names=[f"Player slot {index + 1}" for index in range(entrant_count)],
            entrants=[{} for _ in range(entrant_count)],
        )

    def play(self, entrants: list[dict[str, Any]], seed: str) -> PlayedRound:
        raise RuntimeError("Pig Fart plays one feeding at a time.")

    def describe_entrant(self, entrant: dict[str, Any], *, is_played: bool) -> dict[str, str]:
        return {}

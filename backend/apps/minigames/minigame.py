"""
What every minigame provides (MINIGAMES.md section 2, "Adding a minigame").

A minigame runs inside a room as a prediction. The minigame makes the entrants
(they become the prediction's answers), players pick one with coins like on any
prediction, and when picks close the minigame plays and its result decides the
correct answer. Rewards use the normal prediction reward math, so a minigame never
creates or removes coins.

A new minigame is a class that extends Minigame, listed in registry.py.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class Lineup:
    """The entrants of a new round, made before anyone picks."""

    # The answers players pick from, in order.
    entrant_names: list[str]
    # What the minigame saves about each entrant, in the same order (e.g. a pig's genes).
    entrants: list[dict[str, Any]]


@dataclass(frozen=True)
class PlayedRound:
    """What happened when the round was played."""

    # Which entrant came first: its place in the lineup (the correct answer's order).
    first_place_index: int
    # What the app needs to show the round being played (e.g. a race replay).
    outcome: dict[str, Any]


class Minigame(ABC):
    # Saved with every round, so it never changes once a minigame is live.
    key: str
    # Shown in the app.
    name: str
    description: str
    # The prediction's question and result rules.
    question: str
    rules: str
    # How many entrants a mod may choose (within the 2 to 10 answers of a prediction).
    min_entrants: int
    max_entrants: int
    default_entrants: int

    @abstractmethod
    def make_lineup(self, entrant_count: int) -> Lineup:
        """Make `entrant_count` new entrants. Runs before any locks are taken."""

    @abstractmethod
    def play(self, entrants: list[dict[str, Any]], seed: str) -> PlayedRound:
        """
        Play the round with the saved entrants. The same entrants and seed must always
        give the same result. Runs while the prediction is locked, so keep it quick.
        """

    @abstractmethod
    def describe_entrant(self, entrant: dict[str, Any], *, is_played: bool) -> dict[str, str]:
        """
        What players may see about one entrant. Before the round is played this can
        hold back things that would give the result away.
        """

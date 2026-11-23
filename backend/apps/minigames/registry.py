"""
Every minigame Oinkcast has, by key (MINIGAMES.md section 2).

Adding a minigame:
1. Make a folder next to pig_race/ with a class that extends Minigame (minigame.py).
2. Add it to MINIGAMES below.
3. Teach the frontend to draw it (frontend/src/features/minigames/).
"""

from apps.minigames.errors import MinigameNotFoundError
from apps.minigames.minigame import Minigame
from apps.minigames.pig_race.game import PigRace

ALL_MINIGAMES: tuple[Minigame, ...] = (PigRace(),)

MINIGAMES: dict[str, Minigame] = {minigame.key: minigame for minigame in ALL_MINIGAMES}


def get_minigame(key: str) -> Minigame:
    minigame = MINIGAMES.get(key)
    if minigame is None:
        raise MinigameNotFoundError()
    return minigame

"""
Every minigame Oinkcast has, by key (MINIGAMES.md section 2).

Adding a minigame:
1. Make a folder next to pig_race/ with a class that extends Minigame (minigame.py). A game
   with pigs gets its genes, names and fair lineups from pigs/.
2. Add it to ALL_MINIGAMES below.
3. Teach the frontend to draw it (frontend/src/features/minigames/).
"""

from apps.minigames.errors import MinigameNotFoundError
from apps.minigames.minigame import Minigame
from apps.minigames.pig_fart.game import PigFart
from apps.minigames.pig_race.game import PigRace
from apps.minigames.pig_splash.game import PigSplash

ALL_MINIGAMES: tuple[Minigame, ...] = (PigRace(), PigSplash(), PigFart())

MINIGAMES: dict[str, Minigame] = {minigame.key: minigame for minigame in ALL_MINIGAMES}


def get_minigame(key: str) -> Minigame:
    minigame = MINIGAMES.get(key)
    if minigame is None:
        raise MinigameNotFoundError()
    return minigame

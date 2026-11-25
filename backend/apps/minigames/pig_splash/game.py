"""
The pig splash minigame (MINIGAMES.md section 4).

Pigs in floaties drop into glasses of water, one glass each, all at once, and a faucet drips
into every glass. Players see each
pig's body and floatie before picking (a big belly, a tiny floatie...) and can judge how deep
it will sink; its temper (leak, kicks and thirst) stays hidden until the splash is over.
"""

import random
from typing import Any

from apps.minigames.minigame import Lineup, Minigame, PlayedRound
from apps.minigames.pig_splash.genes import SPLASH_PIG_BREED
from apps.minigames.pig_splash.splash import (
    BRIM_LEVEL,
    START_LEVEL,
    STEPS_PER_SECOND,
    SplashResult,
    play_splash,
)
from apps.minigames.pigs.genes import PigTraits
from apps.minigames.pigs.lineups import roll_close_lineup
from apps.minigames.pigs.names import pick_pig_names


class PigSplash(Minigame):
    key = "pig_splash"
    name = "Pig splash"
    description = (
        "Pigs in floaties drop into glasses of water, all at once, under dripping faucets. "
        "Pick the pig you think overflows its glass first."
    )
    question = "Which pig overflows its glass first?"
    rules = (
        "The splash decides the result. When picks close, every pig drops into its own glass of "
        "water at the same time, and a faucet drips into every glass. The first pig to overflow "
        "its glass is the correct answer."
    )
    min_entrants = 2
    max_entrants = 6
    default_entrants = 4

    def make_lineup(self, entrant_count: int) -> Lineup:
        # The operating system's randomness, so nobody can work out the pigs in advance.
        randomizer = random.SystemRandom()
        gene_codes = roll_close_lineup(
            breed=SPLASH_PIG_BREED,
            pig_count=entrant_count,
            randomizer=randomizer,
            play_trial=first_pig_to_overflow,
        )
        names = pick_pig_names(randomizer, entrant_count)
        entrants = [{"gene_code": gene_code} for gene_code in gene_codes]
        return Lineup(entrant_names=names, entrants=entrants)

    def play(self, entrants: list[dict[str, Any]], seed: str) -> PlayedRound:
        pigs = [SPLASH_PIG_BREED.read_gene_code(entrant["gene_code"]) for entrant in entrants]
        splash = play_splash(pigs, seed)
        return PlayedRound(first_place_index=splash.overflow_pig_index, outcome=splash_outcome(splash))

    def describe_entrant(self, entrant: dict[str, Any], *, is_played: bool) -> dict[str, str]:
        traits = SPLASH_PIG_BREED.read_gene_code(entrant["gene_code"])
        if is_played:
            return traits
        # Leak, kicks and thirst would give part of the result away, so they wait for the splash.
        return SPLASH_PIG_BREED.visible_traits(traits)


def first_pig_to_overflow(pigs: list[PigTraits], seed: str) -> int:
    """Play the splash once. Returns which pig overflowed its glass first."""
    return play_splash(pigs, seed).overflow_pig_index


def splash_outcome(splash: SplashResult) -> dict[str, Any]:
    """The saved splash, for the replay in the app (MINIGAMES.md section 4, "Replay")."""
    frames = []
    for glasses in splash.frames:
        # Short lists instead of named values: a splash has hundreds of them.
        frames.append([[glass.level, glass.depth_percent, glass.air_percent] for glass in glasses])

    return {
        "brim_level": BRIM_LEVEL,
        "start_level": START_LEVEL,
        "steps_per_second": STEPS_PER_SECOND,
        "overflow_pig_index": splash.overflow_pig_index,
        "frames": frames,
        "actions": [
            {
                "pig_index": action.pig_index,
                "kind": action.kind,
                "start_step": action.start_step,
                "end_step": action.end_step,
            }
            for action in splash.actions
        ],
        "drips": splash.drip_steps_by_pig,
    }

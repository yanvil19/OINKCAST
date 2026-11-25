"""
The pig race minigame (MINIGAMES.md section 3).

Pigs made from random genes race to the finish line. Players see each pig's body
before picking (long legs, a big head...) and can judge how it will run; its temper
(energy and focus) stays hidden until the race is over.
"""

import random
from typing import Any

from apps.minigames.minigame import Lineup, Minigame, PlayedRound
from apps.minigames.pig_race.genes import RACE_PIG_BREED
from apps.minigames.pig_race.race import STEPS_PER_SECOND, TRACK_LENGTH, RaceResult, run_race
from apps.minigames.pigs.genes import PigTraits
from apps.minigames.pigs.lineups import roll_close_lineup
from apps.minigames.pigs.names import pick_pig_names


class PigRace(Minigame):
    key = "pig_race"
    name = "Pig race"
    description = (
        "Pigs with their own genes race to the finish line. Pick the pig you think crosses it first."
    )
    question = "Which pig crosses the finish line first?"
    rules = (
        "The race decides the result. When picks close, the pigs race, "
        "and the first pig over the finish line is the correct answer."
    )
    min_entrants = 2
    max_entrants = 6
    default_entrants = 4

    def make_lineup(self, entrant_count: int) -> Lineup:
        # The operating system's randomness, so nobody can work out the pigs in advance.
        randomizer = random.SystemRandom()
        gene_codes = roll_close_lineup(
            breed=RACE_PIG_BREED,
            pig_count=entrant_count,
            randomizer=randomizer,
            play_trial=first_pig_in_race,
        )
        names = pick_pig_names(randomizer, entrant_count)
        entrants = [{"gene_code": gene_code} for gene_code in gene_codes]
        return Lineup(entrant_names=names, entrants=entrants)

    def play(self, entrants: list[dict[str, Any]], seed: str) -> PlayedRound:
        pigs = [RACE_PIG_BREED.read_gene_code(entrant["gene_code"]) for entrant in entrants]
        race = run_race(pigs, seed)
        return PlayedRound(first_place_index=race.finish_order[0], outcome=race_outcome(race))

    def describe_entrant(self, entrant: dict[str, Any], *, is_played: bool) -> dict[str, str]:
        traits = RACE_PIG_BREED.read_gene_code(entrant["gene_code"])
        if is_played:
            return traits
        # Energy and focus would give part of the result away, so they wait for the race.
        return RACE_PIG_BREED.visible_traits(traits)


def first_pig_in_race(pigs: list[PigTraits], seed: str) -> int:
    """Race the pigs once. Returns which pig crossed the finish line first."""
    return run_race(pigs, seed).finish_order[0]


def race_outcome(race: RaceResult) -> dict[str, Any]:
    """The saved race, for the replay in the app (MINIGAMES.md section 3, "Replay")."""
    return {
        "track_length": TRACK_LENGTH,
        "steps_per_second": STEPS_PER_SECOND,
        "finish_order": race.finish_order,
        "frames": race.frames,
        "pauses": [
            {
                "pig_index": pause.pig_index,
                "kind": pause.kind,
                "start_step": pause.start_step,
                "end_step": pause.end_step,
            }
            for pause in race.pauses
        ],
    }

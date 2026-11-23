"""
The pig race minigame (MINIGAMES.md section 3).

Pigs made from random genes race to the finish line. Players see each pig's body
before picking (long legs, a big head...) and can judge how it will run; its temper
(energy and focus) stays hidden until the race is over.
"""

import random
from typing import Any

from apps.minigames.minigame import Lineup, Minigame, PlayedRound
from apps.minigames.pig_race.genes import read_gene_code, roll_gene_code, visible_traits
from apps.minigames.pig_race.names import pick_pig_names
from apps.minigames.pig_race.race import STEPS_PER_SECOND, TRACK_LENGTH, RaceResult, run_race

# A new lineup is raced this many times in secret before it's used, to check every
# race is close enough to be worth picking on.
TRIAL_RACES_PER_LINEUP = 50
MOST_LINEUP_ROLLS = 10
# The biggest share of trial races one pig may finish first, by the number of pigs. Above
# this, one pig is too sure a thing and the lineup is rolled again.
MOST_FIRST_PLACE_SHARE_BY_PIG_COUNT = {2: 0.7, 3: 0.6, 4: 0.5, 5: 0.45, 6: 0.4}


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
        gene_codes = roll_close_lineup(randomizer, entrant_count)
        names = pick_pig_names(randomizer, entrant_count)
        entrants = [{"gene_code": gene_code} for gene_code in gene_codes]
        return Lineup(entrant_names=names, entrants=entrants)

    def play(self, entrants: list[dict[str, Any]], seed: str) -> PlayedRound:
        pigs = [read_gene_code(entrant["gene_code"]) for entrant in entrants]
        race = run_race(pigs, seed)
        return PlayedRound(first_place_index=race.finish_order[0], outcome=race_outcome(race))

    def describe_entrant(self, entrant: dict[str, Any], *, is_played: bool) -> dict[str, str]:
        traits = read_gene_code(entrant["gene_code"])
        if is_played:
            return traits
        # Energy and focus would give part of the result away, so they wait for the race.
        return visible_traits(traits)


def roll_close_lineup(randomizer: random.Random, pig_count: int) -> list[str]:
    """
    Gene codes for `pig_count` pigs where no pig is a sure thing. If no lineup passes
    in MOST_LINEUP_ROLLS tries, the closest one rolled is used.
    """
    most_first_place_share = MOST_FIRST_PLACE_SHARE_BY_PIG_COUNT[pig_count]
    closest_lineup: list[str] = []
    closest_top_pig_share = 1.0

    for _roll in range(MOST_LINEUP_ROLLS):
        gene_codes = [roll_gene_code(randomizer) for _pig in range(pig_count)]
        top_pig_share = top_pig_first_place_share(gene_codes, randomizer)
        if top_pig_share <= most_first_place_share:
            return gene_codes
        if top_pig_share < closest_top_pig_share:
            closest_lineup = gene_codes
            closest_top_pig_share = top_pig_share
    return closest_lineup


def top_pig_first_place_share(gene_codes: list[str], randomizer: random.Random) -> float:
    """
    Race the pigs TRIAL_RACES_PER_LINEUP times. Returns the share of those races finished
    first by the pig that finished first most often.
    """
    pigs = [read_gene_code(gene_code) for gene_code in gene_codes]
    first_places_by_pig_index = [0] * len(pigs)
    for _trial in range(TRIAL_RACES_PER_LINEUP):
        trial_seed = str(randomizer.random())
        race = run_race(pigs, trial_seed)
        first_place_index = race.finish_order[0]
        first_places_by_pig_index[first_place_index] += 1
    return max(first_places_by_pig_index) / TRIAL_RACES_PER_LINEUP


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

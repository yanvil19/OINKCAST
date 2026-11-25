"""
Lineups of pigs where no pig is a sure thing (MINIGAMES.md section 2, "Pigs").

A new lineup plays its minigame many times in secret before it's used, with throwaway
seeds. These trials say nothing about the real round: its seed is only made after picks
close.
"""

import random
from collections.abc import Callable

from apps.minigames.pigs.genes import PigBreed, PigTraits

TRIALS_PER_LINEUP = 50
MOST_LINEUP_ROLLS = 10
# The biggest share of the trials one pig may come first in, by the number of pigs. Above
# this, one pig is too sure a thing and the lineup is rolled again.
MOST_FIRST_PLACE_SHARE_BY_PIG_COUNT = {2: 0.7, 3: 0.6, 4: 0.5, 5: 0.45, 6: 0.4}

# Plays the minigame once with these pigs and this seed. Returns the first pig's index.
PlayTrial = Callable[[list[PigTraits], str], int]


def roll_close_lineup(
    *, breed: PigBreed, pig_count: int, randomizer: random.Random, play_trial: PlayTrial
) -> list[str]:
    """
    Gene codes for `pig_count` pigs where no pig is a sure thing. If no lineup passes
    in MOST_LINEUP_ROLLS tries, the closest one rolled is used.
    """
    most_first_place_share = MOST_FIRST_PLACE_SHARE_BY_PIG_COUNT[pig_count]
    closest_lineup: list[str] | None = None
    closest_top_pig_share = 1.0

    for _roll in range(MOST_LINEUP_ROLLS):
        gene_codes = [breed.roll_gene_code(randomizer) for _pig in range(pig_count)]
        pigs = [breed.read_gene_code(gene_code) for gene_code in gene_codes]
        top_pig_share = top_pig_first_place_share(pigs, randomizer, play_trial)
        if top_pig_share <= most_first_place_share:
            return gene_codes
        if closest_lineup is None or top_pig_share < closest_top_pig_share:
            closest_lineup = gene_codes
            closest_top_pig_share = top_pig_share

    if closest_lineup is None:
        raise ValueError("MOST_LINEUP_ROLLS has to be at least 1.")
    return closest_lineup


def top_pig_first_place_share(
    pigs: list[PigTraits], randomizer: random.Random, play_trial: PlayTrial
) -> float:
    """
    Play TRIALS_PER_LINEUP trials. Returns the share of them where the pig that came first
    most often came first.
    """
    first_places_by_pig_index = [0] * len(pigs)
    for _trial in range(TRIALS_PER_LINEUP):
        trial_seed = str(randomizer.random())
        first_place_index = play_trial(pigs, trial_seed)
        first_places_by_pig_index[first_place_index] += 1
    return max(first_places_by_pig_index) / TRIALS_PER_LINEUP

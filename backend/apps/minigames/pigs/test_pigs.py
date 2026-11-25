"""Tests for what every minigame with pigs shares: genes, lineups and names (MINIGAMES.md section 2)."""

import random

import pytest

from apps.minigames.pigs.genes import Gene, PigBreed, PigTraits
from apps.minigames.pigs.lineups import roll_close_lineup, top_pig_first_place_share
from apps.minigames.pigs.names import pick_pig_names

# A small breed: one gene players see and one that's hidden.
TEST_BREED = PigBreed(
    genes=(
        Gene("belly", ("slim", "round", "chubby", "very_chubby"), (25, 25, 25, 25)),
        Gene("mood", ("calm", "happy", "silly", "grumpy"), (25, 25, 25, 25), is_hidden=True),
    )
)


# --- Genes ------------------------------------------------------------------


def test_rolled_gene_codes_have_one_letter_per_gene() -> None:
    gene_code = TEST_BREED.roll_gene_code(random.Random(7))

    assert len(gene_code) == TEST_BREED.gene_code_length
    assert TEST_BREED.is_valid_gene_code(gene_code)


def test_reading_a_gene_code_gives_every_genes_option() -> None:
    traits = TEST_BREED.read_gene_code("AG")

    assert traits == {"belly": "slim", "mood": "grumpy"}


@pytest.mark.parametrize("gene_code", ["XX", "A", "AAA", ""])
def test_reading_something_that_is_not_a_gene_code_fails(gene_code: str) -> None:
    with pytest.raises(ValueError):
        TEST_BREED.read_gene_code(gene_code)


def test_visible_traits_leave_out_hidden_genes() -> None:
    traits = TEST_BREED.read_gene_code("TT")

    shown = TEST_BREED.visible_traits(traits)

    assert shown == {"belly": "round"}


# --- Lineups ----------------------------------------------------------------


def play_fair_trial(pigs: list[PigTraits], seed: str) -> int:
    """Any pig can come first."""
    return random.Random(seed).randrange(len(pigs))


def play_one_sided_trial(_pigs: list[PigTraits], _seed: str) -> int:
    """The first pig always comes first."""
    return 0


def test_a_close_lineup_has_the_asked_number_of_valid_pigs() -> None:
    gene_codes = roll_close_lineup(
        breed=TEST_BREED, pig_count=5, randomizer=random.Random(11), play_trial=play_fair_trial
    )

    assert len(gene_codes) == 5
    assert all(TEST_BREED.is_valid_gene_code(gene_code) for gene_code in gene_codes)


def test_a_lineup_still_comes_when_no_roll_is_close() -> None:
    gene_codes = roll_close_lineup(
        breed=TEST_BREED, pig_count=3, randomizer=random.Random(11), play_trial=play_one_sided_trial
    )

    assert len(gene_codes) == 3


def test_top_pig_share_is_the_share_of_the_pig_that_came_first_most_often() -> None:
    pigs = [TEST_BREED.read_gene_code("AA"), TEST_BREED.read_gene_code("TT")]

    share = top_pig_first_place_share(pigs, random.Random(5), play_one_sided_trial)

    assert share == 1.0


# --- Names ------------------------------------------------------------------


def test_pig_names_in_one_round_are_all_different() -> None:
    names = pick_pig_names(random.Random(3), 6)

    assert len({name.lower() for name in names}) == 6

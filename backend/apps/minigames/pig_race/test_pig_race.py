"""Pig race tests: genes, the race simulation and the minigame (MINIGAMES.md section 3)."""

import random

import pytest

from apps.minigames.pig_race.game import PigRace, roll_close_lineup
from apps.minigames.pig_race.genes import (
    GENE_CODE_LENGTH,
    PIG_GENES,
    is_valid_gene_code,
    read_gene_code,
    roll_gene_code,
    visible_traits,
)
from apps.minigames.pig_race.names import pick_pig_names
from apps.minigames.pig_race.race import SLEEP, SNIFF, TRACK_LENGTH, TRIP, run_race, running_numbers

# An ordinary pig, as a gene code: every gene on its first option except the ones we change.
ORDINARY_PIG_TRAITS = {
    "body_length": "normal",
    "belly": "round",
    "leg_length": "normal",
    "leg_thickness": "normal",
    "leg_slope": "straight",
    "head_size": "normal",
    "snout": "normal",
    "ears": "floppy",
    "eyes": "dots",
    "tail": "curl",
    "coat": "bubblegum",
    "pattern": "none",
    "pattern_color": "grape",
    "energy": "steady",
    "focus": "focused",
}


def pig_with(**changes: str) -> dict[str, str]:
    return {**ORDINARY_PIG_TRAITS, **changes}


# --- Genes ------------------------------------------------------------------


def test_rolled_gene_codes_have_one_letter_per_gene() -> None:
    randomizer = random.Random(7)

    gene_code = roll_gene_code(randomizer)

    assert len(gene_code) == GENE_CODE_LENGTH
    assert is_valid_gene_code(gene_code)


def test_reading_a_gene_code_gives_every_genes_option() -> None:
    gene_code = "A" * GENE_CODE_LENGTH

    traits = read_gene_code(gene_code)

    expected_traits = {gene.name: gene.options[0] for gene in PIG_GENES}
    assert traits == expected_traits


def test_reading_a_gene_code_with_wrong_letters_fails() -> None:
    with pytest.raises(ValueError):
        read_gene_code("X" * GENE_CODE_LENGTH)


def test_visible_traits_leave_out_the_hidden_temper_genes() -> None:
    traits = read_gene_code("T" * GENE_CODE_LENGTH)

    shown = visible_traits(traits)

    assert "energy" not in shown
    assert "focus" not in shown
    assert shown["leg_length"] == "short"


# --- Running numbers --------------------------------------------------------


def test_longer_legs_give_a_higher_top_speed() -> None:
    stubby_pig = running_numbers(pig_with(leg_length="stubby"))
    tall_pig = running_numbers(pig_with(leg_length="tall"))

    assert tall_pig.top_speed > stubby_pig.top_speed


def test_a_heavy_pig_is_slower_than_a_light_one() -> None:
    light_pig = running_numbers(pig_with(body_length="short", belly="slim", head_size="small"))
    heavy_pig = running_numbers(pig_with(body_length="sausage", belly="very_chubby", head_size="giant"))

    assert light_pig.top_speed > heavy_pig.top_speed


def test_a_tall_pig_leaning_forward_trips_more_than_a_low_steady_one() -> None:
    wobbly_pig = running_numbers(pig_with(leg_length="tall", leg_slope="far_forward", head_size="giant"))
    steady_pig = running_numbers(pig_with(leg_length="stubby", leg_thickness="chunky", body_length="sausage"))

    assert wobbly_pig.trip_chance_per_step > steady_pig.trip_chance_per_step


def test_a_focused_pig_never_stops_to_sniff() -> None:
    focused_pig = running_numbers(pig_with(focus="focused"))

    assert focused_pig.sniff_chance_per_step == 0


def test_a_pig_with_sleepy_eyes_dozes_off_more_often() -> None:
    sleepy_pig = running_numbers(pig_with(eyes="sleepy"))
    wide_awake_pig = running_numbers(pig_with(eyes="sparkly"))

    assert sleepy_pig.sleep_chance_per_step > wide_awake_pig.sleep_chance_per_step > 0


# --- The race ---------------------------------------------------------------


def test_the_same_pigs_and_seed_always_give_the_same_race() -> None:
    pigs = [pig_with(leg_length="tall"), pig_with(belly="chubby"), pig_with(focus="very_curious")]

    first_race = run_race(pigs, "same-seed")
    second_race = run_race(pigs, "same-seed")

    assert first_race == second_race


def test_identical_pigs_can_each_come_first_with_different_seeds() -> None:
    pigs = [pig_with(), pig_with(), pig_with()]

    first_places = {run_race(pigs, f"seed-{number}").finish_order[0] for number in range(40)}

    assert first_places == {0, 1, 2}


def test_every_frame_has_a_position_for_each_pig_and_nobody_runs_backwards() -> None:
    pigs = [pig_with(), pig_with(leg_slope="far_forward"), pig_with(focus="very_curious")]

    race = run_race(pigs, "frames")

    assert race.frames[0] == [0, 0, 0]
    for previous_frame, frame in zip(race.frames, race.frames[1:], strict=False):
        assert len(frame) == len(pigs)
        for previous_position, position in zip(previous_frame, frame, strict=True):
            assert previous_position <= position <= TRACK_LENGTH
    assert race.frames[-1] == [TRACK_LENGTH, TRACK_LENGTH, TRACK_LENGTH]


def test_first_place_goes_to_the_first_pig_to_reach_the_finish_line() -> None:
    pigs = [pig_with(), pig_with(leg_length="tall"), pig_with(leg_length="short"), pig_with(belly="chubby")]

    race = run_race(pigs, "who-is-first")

    first_frame_at_the_line = []
    for pig_index in range(len(pigs)):
        frame_number = next(
            number for number, frame in enumerate(race.frames) if frame[pig_index] == TRACK_LENGTH
        )
        first_frame_at_the_line.append(frame_number)
    first_place = race.finish_order[0]
    assert first_frame_at_the_line[first_place] == min(first_frame_at_the_line)
    assert sorted(race.finish_order) == [0, 1, 2, 3]


def test_a_paused_pig_does_not_move_during_its_pause() -> None:
    pigs = [pig_with(leg_length="tall", leg_slope="far_forward", head_size="giant", focus="very_curious")] * 3
    race = run_race(pigs, "pauses")

    pause = race.pauses[0]
    positions_during_pause = {
        race.frames[step][pause.pig_index] for step in range(pause.start_step, pause.end_step)
    }
    assert len(positions_during_pause) == 1


def test_every_kind_of_pause_happens_and_a_nap_lasts_longest() -> None:
    pigs = [
        pig_with(leg_length="tall", leg_slope="far_forward", focus="very_curious", eyes="sleepy"),
        pig_with(leg_length="tall", leg_slope="far_forward", focus="very_curious", eyes="sleepy"),
    ]

    all_pauses = [pause for number in range(60) for pause in run_race(pigs, f"naps-{number}").pauses]

    steps_by_kind: dict[str, list[int]] = {}
    for pause in all_pauses:
        steps_by_kind.setdefault(pause.kind, []).append(pause.end_step - pause.start_step)
    assert set(steps_by_kind) == {TRIP, SNIFF, SLEEP}
    assert min(steps_by_kind[SLEEP]) > max(steps_by_kind[TRIP])
    assert min(steps_by_kind[SLEEP]) > max(steps_by_kind[SNIFF])


# --- The minigame -----------------------------------------------------------


def test_pig_names_in_one_race_are_all_different() -> None:
    names = pick_pig_names(random.Random(3), 6)

    assert len({name.lower() for name in names}) == 6


def test_a_close_lineup_has_the_asked_number_of_valid_pigs() -> None:
    gene_codes = roll_close_lineup(random.Random(11), 5)

    assert len(gene_codes) == 5
    assert all(is_valid_gene_code(gene_code) for gene_code in gene_codes)


def test_make_lineup_gives_a_name_and_genes_for_each_pig() -> None:
    lineup = PigRace().make_lineup(4)

    assert len(lineup.entrant_names) == 4
    assert len(lineup.entrants) == 4
    assert all(is_valid_gene_code(entrant["gene_code"]) for entrant in lineup.entrants)


def test_temper_is_hidden_until_the_race_is_played() -> None:
    entrant = {"gene_code": "A" * GENE_CODE_LENGTH}

    before_the_race = PigRace().describe_entrant(entrant, is_played=False)
    after_the_race = PigRace().describe_entrant(entrant, is_played=True)

    assert "energy" not in before_the_race
    assert after_the_race["energy"] == "steady"


def test_playing_gives_first_place_and_the_replay() -> None:
    entrants = [{"gene_code": "A" * GENE_CODE_LENGTH}, {"gene_code": "C" * GENE_CODE_LENGTH}]

    played_round = PigRace().play(entrants, "replay-seed")

    outcome = played_round.outcome
    assert played_round.first_place_index == outcome["finish_order"][0]
    assert outcome["track_length"] == TRACK_LENGTH
    assert outcome["steps_per_second"] == 10
    assert outcome["frames"][0] == [0, 0]

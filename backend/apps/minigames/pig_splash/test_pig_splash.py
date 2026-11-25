"""Pig splash tests: the splash simulation and the minigame (MINIGAMES.md section 4)."""

from itertools import pairwise, product

from apps.minigames.pig_splash.game import PigSplash
from apps.minigames.pig_splash.genes import SPLASH_PIG_BREED
from apps.minigames.pig_splash.splash import (
    BRIM_LEVEL,
    KICK,
    LONGEST_SPLASH_STEPS,
    MOST_SIPS_PER_PIG,
    SIP,
    START_LEVEL,
    STEPS_BEFORE_FIRST_ACTION,
    STEPS_BEFORE_FIRST_DRIP,
    VOLUME_POINTS,
    WATER_PER_DRIP,
    floating_depth,
    floating_numbers,
    play_splash,
)

GENE_CODE_LENGTH = SPLASH_PIG_BREED.gene_code_length

ORDINARY_PIG_TRAITS = {
    "belly": "round",
    "head_size": "normal",
    "leg_length": "normal",
    "floatie_size": "normal",
    "floatie_style": "stripes",
    "floatie_color": "lemon",
    "snout": "normal",
    "ears": "floppy",
    "eyes": "dots",
    "coat": "bubblegum",
    "pattern": "none",
    "pattern_color": "grape",
    "leak": "slow",
    "kicks": "steady",
    "thirst": "steady",
}


def pig_with(**changes: str) -> dict[str, str]:
    return {**ORDINARY_PIG_TRAITS, **changes}


BIGGEST_PIG = pig_with(
    belly="very_chubby",
    head_size="giant",
    leg_length="tall",
    floatie_size="tiny",
    leak="hissing",
    kicks="very_wriggly",
    thirst="not_thirsty",
)
SMALLEST_PIG = pig_with(
    belly="slim",
    head_size="small",
    leg_length="stubby",
    floatie_size="big",
    leak="tiny",
    kicks="calm",
    thirst="very_thirsty",
)


# --- Genes ------------------------------------------------------------------


def test_every_pig_has_a_floatie() -> None:
    for letter in "ATCG":
        traits = SPLASH_PIG_BREED.read_gene_code(letter * GENE_CODE_LENGTH)

        assert traits["floatie_size"] in {"tiny", "small", "normal", "big"}
        assert traits["floatie_style"] in {"stripes", "dots", "donut", "duck"}


# --- Floating numbers -------------------------------------------------------


def test_a_bigger_pig_pushes_more_water_up() -> None:
    assert floating_numbers(BIGGEST_PIG).volume > floating_numbers(SMALLEST_PIG).volume


def test_a_bigger_floatie_holds_the_same_pig_higher() -> None:
    tiny_floatie = floating_numbers(pig_with(floatie_size="tiny"))
    big_floatie = floating_numbers(pig_with(floatie_size="big"))

    assert floating_depth(big_floatie, air=1.0) < floating_depth(tiny_floatie, air=1.0)


def test_a_pig_sinks_deeper_as_its_floatie_loses_air() -> None:
    numbers = floating_numbers(pig_with())

    assert floating_depth(numbers, air=0.4) > floating_depth(numbers, air=1.0)
    assert floating_depth(numbers, air=0.0) == 1.0


def test_a_pig_that_is_not_thirsty_never_sips() -> None:
    assert floating_numbers(pig_with(thirst="not_thirsty")).sip_chance_per_step == 0


# --- The splash -------------------------------------------------------------


def test_the_same_pigs_and_seed_always_give_the_same_splash() -> None:
    pigs = [pig_with(belly="chubby"), pig_with(leak="fast"), pig_with(thirst="very_thirsty")]

    first_splash = play_splash(pigs, "same-seed")
    second_splash = play_splash(pigs, "same-seed")

    assert first_splash == second_splash


def test_identical_pigs_can_each_overflow_first_with_different_seeds() -> None:
    pigs = [pig_with(), pig_with(), pig_with()]

    first_pigs = {play_splash(pigs, f"seed-{number}").overflow_pig_index for number in range(40)}

    assert first_pigs == {0, 1, 2}


def test_every_pig_touches_the_water_at_the_same_time() -> None:
    splash = play_splash([BIGGEST_PIG, SMALLEST_PIG, pig_with()], "all-at-once")

    for glass in splash.frames[0]:
        assert glass.level == START_LEVEL
        assert glass.depth_percent == 0
        assert glass.air_percent == 100


def test_only_the_first_glass_to_overflow_reaches_the_brim() -> None:
    pigs = [pig_with(), pig_with(belly="chubby"), pig_with(floatie_size="tiny"), pig_with(leak="fast")]

    for number in range(30):
        splash = play_splash(pigs, f"overflow-{number}")

        last_levels = [glass.level for glass in splash.frames[-1]]
        glasses_at_the_brim = [index for index, level in enumerate(last_levels) if level >= BRIM_LEVEL]
        assert glasses_at_the_brim == [splash.overflow_pig_index]
        for glasses in splash.frames[:-1]:
            assert max(glass.level for glass in glasses) < BRIM_LEVEL


def test_no_glass_overflows_from_the_drop_itself() -> None:
    for number in range(50):
        splash = play_splash([BIGGEST_PIG, BIGGEST_PIG], f"big-drop-{number}")

        assert len(splash.frames) > 4 * STEPS_BEFORE_FIRST_ACTION


def test_every_body_and_floatie_overflows_before_the_safety_stop() -> None:
    bodies = product(
        VOLUME_POINTS["belly"], ["small", "giant"], ["stubby", "tall"], ["tiny", "big"], ["tiny", "hissing"]
    )

    for belly, head_size, leg_length, floatie_size, leak in bodies:
        pig = pig_with(
            belly=belly,
            head_size=head_size,
            leg_length=leg_length,
            floatie_size=floatie_size,
            leak=leak,
            thirst="very_thirsty",
        )
        splash = play_splash([pig], f"{belly}-{head_size}-{leg_length}-{floatie_size}-{leak}")

        assert splash.frames[-1][0].level == BRIM_LEVEL
        assert len(splash.frames) < LONGEST_SPLASH_STEPS


def test_the_faucet_is_what_fills_the_glass() -> None:
    # The drips the players see have to explain why the water goes up.
    for number in range(20):
        splash = play_splash([pig_with()], f"faucet-{number}")

        settled_level = splash.frames[STEPS_BEFORE_FIRST_DRIP][0].level
        water_dripped = WATER_PER_DRIP * len(splash.drip_steps_by_pig[0])
        assert water_dripped > 0.6 * (BRIM_LEVEL - settled_level)


def test_every_glass_has_its_own_faucet() -> None:
    splash = play_splash([pig_with(), pig_with(), pig_with()], "own-faucets")

    assert len(splash.drip_steps_by_pig) == 3
    assert splash.drip_steps_by_pig[0] != splash.drip_steps_by_pig[1]


def test_no_faucet_drips_before_the_pigs_settle() -> None:
    for number in range(20):
        splash = play_splash([pig_with(), pig_with()], f"settle-{number}")

        for drip_steps in splash.drip_steps_by_pig:
            assert min(drip_steps) > STEPS_BEFORE_FIRST_DRIP


def test_drips_land_one_after_the_other_until_the_splash_ends() -> None:
    splash = play_splash([pig_with(), pig_with(belly="slim")], "one-by-one")

    last_step = len(splash.frames) - 1
    for drip_steps in splash.drip_steps_by_pig:
        assert all(step < next_step for step, next_step in pairwise(drip_steps))
        assert drip_steps[-1] <= last_step


def test_a_floatie_only_ever_loses_air() -> None:
    splash = play_splash([pig_with(), pig_with(leak="hissing")], "air")

    for glasses_before, glasses in pairwise(splash.frames):
        for glass_before, glass in zip(glasses_before, glasses, strict=True):
            assert glass.air_percent <= glass_before.air_percent


def test_pigs_kick_and_sip_but_only_after_they_settle() -> None:
    pigs = [pig_with(kicks="very_wriggly", thirst="very_thirsty")] * 2

    actions = [action for number in range(30) for action in play_splash(pigs, f"acts-{number}").actions]

    assert {action.kind for action in actions} == {KICK, SIP}
    assert min(action.start_step for action in actions) >= STEPS_BEFORE_FIRST_ACTION


def test_a_pig_does_one_thing_at_a_time_and_stops_sipping_when_full() -> None:
    pigs = [pig_with(kicks="very_wriggly", thirst="very_thirsty")] * 3

    for number in range(20):
        splash = play_splash(pigs, f"one-thing-{number}")

        for pig_index in range(len(pigs)):
            own_actions = [action for action in splash.actions if action.pig_index == pig_index]
            for action, next_action in pairwise(own_actions):
                assert next_action.start_step >= action.end_step
            sip_count = sum(1 for action in own_actions if action.kind == SIP)
            assert sip_count <= MOST_SIPS_PER_PIG


# --- The minigame -----------------------------------------------------------


def test_make_lineup_gives_a_name_and_genes_for_each_pig() -> None:
    lineup = PigSplash().make_lineup(4)

    assert len(lineup.entrant_names) == 4
    assert len(lineup.entrants) == 4
    assert all(SPLASH_PIG_BREED.is_valid_gene_code(entrant["gene_code"]) for entrant in lineup.entrants)


def test_temper_is_hidden_until_the_splash_is_played() -> None:
    entrant = {"gene_code": "A" * GENE_CODE_LENGTH}

    before_the_splash = PigSplash().describe_entrant(entrant, is_played=False)
    after_the_splash = PigSplash().describe_entrant(entrant, is_played=True)

    assert {"leak", "kicks", "thirst"}.isdisjoint(before_the_splash)
    assert before_the_splash["floatie_size"] == "tiny"
    assert after_the_splash["leak"] == "tiny"


def test_playing_gives_the_first_overflow_and_the_replay() -> None:
    entrants = [{"gene_code": "A" * GENE_CODE_LENGTH}, {"gene_code": "C" * GENE_CODE_LENGTH}]

    played_round = PigSplash().play(entrants, "replay-seed")

    outcome = played_round.outcome
    assert played_round.first_place_index == outcome["overflow_pig_index"]
    assert outcome["brim_level"] == BRIM_LEVEL
    assert outcome["steps_per_second"] == 10
    assert outcome["frames"][0] == [[START_LEVEL, 0, 100], [START_LEVEL, 0, 100]]
    assert len(outcome["drips"]) == 2

"""
Playing a pig splash (MINIGAMES.md section 4, "The splash").

Not real physics: a small step-by-step simulation. Every pig lands in its own glass of water
at the same moment and floats, which pushes the water up. A faucet drips into each glass and
fills it. A leaky floatie lets its pig sink deeper, kicks make the water slosh, and sips make it
go down. The first glass to overflow ends the splash.

The same seed always gives the same splash, so a saved one can be checked by playing it again.
"""

import math
import random
from dataclasses import dataclass, field
from typing import NamedTuple

from apps.minigames.pigs.genes import PigTraits

STEPS_PER_SECOND = 10
# A safety stop. The faucets never stop, so every glass overflows well before this.
LONGEST_SPLASH_STEPS = 60 * STEPS_PER_SECOND

# Water levels: 0 is an empty glass and BRIM_LEVEL is full to the brim.
BRIM_LEVEL = 1_000
START_LEVEL = 540

# --- How traits turn into floating numbers ------------------------------------

# How much a pig raises its water with its whole body under.
SMALLEST_VOLUME = 470
VOLUME_PER_POINT = 6
VOLUME_POINTS = {
    "belly": {"slim": 0, "round": 2, "chubby": 4, "very_chubby": 6},
    "head_size": {"small": 0, "normal": 1, "big": 2, "giant": 3},
    "leg_length": {"stubby": 0, "short": 1, "normal": 2, "tall": 3},
}

# How much of a pig's volume a floatie full of air holds above the water.
LIFT_BY_FLOATIE_SIZE = {"tiny": 292, "small": 300, "normal": 308, "big": 316}

# The share of its air a floatie loses each second.
AIR_LOST_PER_SECOND_BY_LEAK = {"tiny": 0.008, "slow": 0.011, "fast": 0.015, "hissing": 0.019}

KICKS_PER_SECOND_BY_KICKS = {"calm": 0.02, "steady": 0.06, "wriggly": 0.11, "very_wriggly": 0.17}
SIPS_PER_SECOND_BY_THIRST = {"not_thirsty": 0.0, "steady": 0.03, "thirsty": 0.07, "very_thirsty": 0.12}

# --- The faucets --------------------------------------------------------------

# Every glass has its own faucet, and its drips are what fill the glass. The first drip lands
# once the pigs have settled after the drop.
STEPS_BEFORE_FIRST_DRIP = 12
WATER_PER_DRIP = 8
# How many steps go by from one drip to the next: (fewest, most).
STEPS_BETWEEN_DRIPS = (3, 7)
# The luck: every faucet drips a little faster or slower than the others all splash.
SHORTEST_DRIP_WAIT = 0.75
LONGEST_DRIP_WAIT = 1.25

# --- What pigs do in the water ------------------------------------------------

KICK = "kick"
SIP = "sip"
# How long each one lasts, in steps: (shortest, longest).
ACTION_STEPS_BY_KIND = {KICK: (8, 14), SIP: (10, 16)}
# After the drop the pigs settle first, so nobody kicks or sips right away.
STEPS_BEFORE_FIRST_ACTION = 12

# A kick sloshes the water up and back down, up to this much, and squeezes some air out.
LOWEST_KICK_SLOSH = 18
HIGHEST_KICK_SLOSH = 50
AIR_LOST_PER_KICK = 0.012
# A sip drinks this much water for good. A pig is full after a few.
WATER_PER_SIP = 14
MOST_SIPS_PER_PIG = 3

# How quickly a pig moves to where it floats, and how much of that speed it keeps each step.
# After the drop it goes a little too deep and bobs back up.
PULL_TO_FLOATING_DEPTH = 0.1
SPEED_KEPT_PER_STEP = 0.68


@dataclass(frozen=True)
class FloatingNumbers:
    """What a pig's traits mean in the water."""

    volume: float
    lift: float
    air_lost_per_step: float
    kick_chance_per_step: float
    sip_chance_per_step: float


@dataclass(frozen=True)
class Action:
    """Something a pig does in the water for a moment: it kicks (`kick`) or drinks (`sip`)."""

    pig_index: int
    kind: str
    start_step: int
    end_step: int


class GlassFrame(NamedTuple):
    """One glass at one step, in whole numbers."""

    # The water level (0 to BRIM_LEVEL).
    level: int
    # How much of the pig's body is under water, in percent.
    depth_percent: int
    # How much air is left in its floatie, in percent.
    air_percent: int


@dataclass(frozen=True)
class SplashResult:
    # The pig whose glass overflowed first.
    overflow_pig_index: int
    # One row per step, starting when the pigs touch the water: every pig's glass.
    frames: list[list[GlassFrame]]
    actions: list[Action]
    # For every pig's glass, the steps when a drip from its faucet landed in it.
    drip_steps_by_pig: list[list[int]]


@dataclass
class PigInGlass:
    """A pig's state while the splash is played."""

    numbers: FloatingNumbers
    # How long this glass's faucet waits between drips, compared to the others (1 is ordinary).
    drip_wait: float
    next_drip_step: int
    drip_steps: list[int] = field(default_factory=list)
    air: float = 1.0
    depth: float = 0.0
    speed: float = 0.0
    level: float = START_LEVEL
    water_drunk: float = 0.0
    sip_count: int = 0
    action: Action | None = None
    kick_slosh: float = 0.0


def floating_numbers(traits: PigTraits) -> FloatingNumbers:
    """Turn a pig's traits into its floating numbers."""
    volume_points = 0
    for gene_name, points_by_option in VOLUME_POINTS.items():
        volume_points += points_by_option[traits[gene_name]]
    volume = SMALLEST_VOLUME + VOLUME_PER_POINT * volume_points

    return FloatingNumbers(
        volume=volume,
        lift=LIFT_BY_FLOATIE_SIZE[traits["floatie_size"]],
        air_lost_per_step=AIR_LOST_PER_SECOND_BY_LEAK[traits["leak"]] / STEPS_PER_SECOND,
        kick_chance_per_step=KICKS_PER_SECOND_BY_KICKS[traits["kicks"]] / STEPS_PER_SECOND,
        sip_chance_per_step=SIPS_PER_SECOND_BY_THIRST[traits["thirst"]] / STEPS_PER_SECOND,
    )


def floating_depth(numbers: FloatingNumbers, air: float) -> float:
    """How deep a pig floats with this much air in its floatie, as a share of its body (0 to 1)."""
    volume_above_water = numbers.lift * air
    return 1 - volume_above_water / numbers.volume


def play_splash(pigs: list[PigTraits], seed: str) -> SplashResult:
    """Drop the pigs into their glasses. The same pigs and seed always give the same splash."""
    randomizer = random.Random(seed)
    pigs_in_glasses = [drop_pig(traits, randomizer) for traits in pigs]

    frames = [glass_frames(pigs_in_glasses, overflow_pig_index=None)]
    actions: list[Action] = []
    overflow_pig_index: int | None = None
    for step in range(1, LONGEST_SPLASH_STEPS + 1):
        levels_before = [pig.level for pig in pigs_in_glasses]
        for pig_index, pig in enumerate(pigs_in_glasses):
            drip_if_due(pig, step, randomizer)
            new_action = start_action(pig, pig_index, step, randomizer)
            if new_action is not None:
                actions.append(new_action)
            move_pig_one_step(pig, step)

        overflow_pig_index = first_to_overflow(levels_before, pigs_in_glasses)
        frames.append(glass_frames(pigs_in_glasses, overflow_pig_index))
        if overflow_pig_index is not None:
            break

    if overflow_pig_index is None:
        # The safety stop: the fullest glass. It never really happens with these numbers.
        levels = [pig.level for pig in pigs_in_glasses]
        overflow_pig_index = levels.index(max(levels))

    return SplashResult(
        overflow_pig_index=overflow_pig_index,
        frames=frames,
        actions=actions,
        drip_steps_by_pig=[pig.drip_steps for pig in pigs_in_glasses],
    )


def drop_pig(traits: PigTraits, randomizer: random.Random) -> PigInGlass:
    """A pig as it touches the water, under its own faucet."""
    drip_wait = randomizer.uniform(SHORTEST_DRIP_WAIT, LONGEST_DRIP_WAIT)
    steps_to_first_drip = steps_until_next_drip(drip_wait, randomizer)
    return PigInGlass(
        numbers=floating_numbers(traits),
        drip_wait=drip_wait,
        next_drip_step=STEPS_BEFORE_FIRST_DRIP + steps_to_first_drip,
    )


def steps_until_next_drip(drip_wait: float, randomizer: random.Random) -> int:
    fewest_steps, most_steps = STEPS_BETWEEN_DRIPS
    return round(randomizer.uniform(fewest_steps, most_steps) * drip_wait)


def drip_if_due(pig: PigInGlass, step: int, randomizer: random.Random) -> None:
    """Land a drip in the glass if it's time for one, and plan the next."""
    if step < pig.next_drip_step:
        return
    pig.drip_steps.append(step)
    pig.next_drip_step = step + steps_until_next_drip(pig.drip_wait, randomizer)


def start_action(pig: PigInGlass, pig_index: int, step: int, randomizer: random.Random) -> Action | None:
    """Maybe start a kick or a sip. Returns it if one starts right now."""
    if pig.action is not None and step >= pig.action.end_step:
        pig.action = None
    if pig.action is not None or step < STEPS_BEFORE_FIRST_ACTION:
        return None

    action_kind = None
    if randomizer.random() < pig.numbers.kick_chance_per_step:
        action_kind = KICK
    elif randomizer.random() < pig.numbers.sip_chance_per_step and pig.sip_count < MOST_SIPS_PER_PIG:
        action_kind = SIP
    if action_kind is None:
        return None

    if action_kind == KICK:
        pig.kick_slosh = randomizer.uniform(LOWEST_KICK_SLOSH, HIGHEST_KICK_SLOSH)
        pig.air = max(pig.air - AIR_LOST_PER_KICK, 0.0)
    else:
        pig.sip_count += 1

    shortest_steps, longest_steps = ACTION_STEPS_BY_KIND[action_kind]
    action_steps = randomizer.randint(shortest_steps, longest_steps)
    pig.action = Action(pig_index=pig_index, kind=action_kind, start_step=step, end_step=step + action_steps)
    return pig.action


def move_pig_one_step(pig: PigInGlass, step: int) -> None:
    """Let some air out, move the pig toward where it floats, and work out its water level."""
    pig.air = max(pig.air - pig.numbers.air_lost_per_step, 0.0)

    pull = (floating_depth(pig.numbers, pig.air) - pig.depth) * PULL_TO_FLOATING_DEPTH
    pig.speed = (pig.speed + pull) * SPEED_KEPT_PER_STEP
    pig.depth = min(max(pig.depth + pig.speed, 0.0), 1.0)

    slosh = 0.0
    if pig.action is not None:
        action_steps = pig.action.end_step - pig.action.start_step
        if pig.action.kind == KICK:
            # Up and back down over the kick, like half a wave.
            share_of_kick = (step - pig.action.start_step) / action_steps
            slosh = pig.kick_slosh * math.sin(math.pi * share_of_kick)
        else:
            pig.water_drunk += WATER_PER_SIP / action_steps

    water_dripped = WATER_PER_DRIP * len(pig.drip_steps)
    water_in_glass = START_LEVEL + water_dripped - pig.water_drunk
    pig.level = water_in_glass + pig.numbers.volume * pig.depth + slosh


def first_to_overflow(levels_before: list[float], pigs_in_glasses: list[PigInGlass]) -> int | None:
    """
    The pig whose glass overflowed first in this step, or None. Two glasses in the same step are
    told apart by the exact moment their water reached the brim. An exact tie goes to the pig
    listed first: it never really happens with these numbers.
    """
    overflows: list[tuple[float, int]] = []
    for pig_index, pig in enumerate(pigs_in_glasses):
        if pig.level < BRIM_LEVEL:
            continue
        level_before = levels_before[pig_index]
        share_of_step_used = (BRIM_LEVEL - level_before) / (pig.level - level_before)
        overflows.append((share_of_step_used, pig_index))

    if not overflows:
        return None
    _earliest_moment, pig_index = min(overflows)
    return pig_index


def glass_frames(pigs_in_glasses: list[PigInGlass], overflow_pig_index: int | None) -> list[GlassFrame]:
    """Every glass right now. Only the glass that overflowed shows water up to the brim."""
    frames = []
    for pig_index, pig in enumerate(pigs_in_glasses):
        highest_level = BRIM_LEVEL if pig_index == overflow_pig_index else BRIM_LEVEL - 1
        frames.append(
            GlassFrame(
                level=min(round(pig.level), highest_level),
                depth_percent=round(pig.depth * 100),
                air_percent=round(pig.air * 100),
            )
        )
    return frames

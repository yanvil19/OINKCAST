"""
Running a pig race (MINIGAMES.md section 3, "The race").

Not real physics: a small step-by-step simulation. Each pig's traits become a few
running numbers (top speed, how fast it speeds up, how often it trips, stops to sniff
or dozes off), then every step each pig moves forward a little. The body decides most
of the race, and a bit of luck (form on the day, wobble, pauses) decides the rest.

The same seed always gives the same race, so a saved race can be checked by running
it again.
"""

import random
from dataclasses import dataclass

from apps.minigames.pig_race.genes import PigTraits

TRACK_LENGTH = 1_000
STEPS_PER_SECOND = 10
# A safety stop. Even the slowest pig finishes well before this.
LONGEST_RACE_STEPS = 60 * STEPS_PER_SECOND

# --- How traits turn into running numbers -----------------------------------

# Track units a pig covers in one step at full speed, before weight.
STRIDE_BY_LEG_LENGTH = {"stubby": 7.1, "short": 7.5, "normal": 7.9, "tall": 8.3}
# Legs leaning forward reach further, and legs leaning back hold a pig back.
STRIDE_BONUS_BY_LEG_SLOPE = {"back": -0.25, "straight": 0.0, "forward": 0.3, "far_forward": 0.6}
# Thick legs push harder: a little more speed, and a quicker start.
PUSH_BY_LEG_THICKNESS = {"thin": 0.98, "normal": 1.0, "thick": 1.02, "chunky": 1.03}

# Weight points slow a pig down. Each point takes this share off its top speed.
SPEED_LOST_PER_WEIGHT_POINT = 0.01
WEIGHT_POINTS = {
    "body_length": {"short": 0, "normal": 1, "long": 2, "sausage": 3},
    "belly": {"slim": 0, "round": 1, "chubby": 2, "very_chubby": 3},
    "head_size": {"small": 0, "normal": 1, "big": 2, "giant": 3},
}

# Balance points: low, wide and long pigs are steady; tall, top-heavy pigs leaning
# forward trip more often.
BALANCE_POINTS = {
    "leg_length": {"stubby": 2, "short": 1, "normal": 0, "tall": -2},
    "leg_slope": {"back": 1, "straight": 0, "forward": -1, "far_forward": -3},
    "leg_thickness": {"thin": -1, "normal": 0, "thick": 1, "chunky": 2},
    "head_size": {"small": 1, "normal": 0, "big": -1, "giant": -2},
    "body_length": {"short": -1, "normal": 0, "long": 1, "sausage": 2},
    "belly": {"slim": 0, "round": 0, "chubby": 1, "very_chubby": 1},
}
TRIPS_PER_SECOND_AT_ZERO_BALANCE = 0.05
TRIPS_PER_SECOND_SAVED_PER_BALANCE_POINT = 0.01
FEWEST_TRIPS_PER_SECOND = 0.005
MOST_TRIPS_PER_SECOND = 0.2

SNIFFS_PER_SECOND_BY_FOCUS = {"focused": 0.0, "steady": 0.01, "curious": 0.03, "very_curious": 0.05}

# Pigs with sleepy eyes doze off now and then; any other pig only once in a long while.
SLEEPS_PER_SECOND_BY_EYES = {"dots": 0.002, "big": 0.002, "sleepy": 0.012, "sparkly": 0.002}

# Speed gained per step, as a share of the top speed, so every pig gets going in about a second.
SPEED_UP_SHARE_PER_STEP = 0.12

# --- Luck ---------------------------------------------------------------------

# Every pig has a better or worse day: its whole race runs this much faster or slower.
LOWEST_FORM = 0.93
HIGHEST_FORM = 1.07
# Each step's speed wobbles a little.
LOWEST_WOBBLE = 0.9
HIGHEST_WOBBLE = 1.1
# How long each pause stops a pig, in steps: (shortest, longest). A nap lasts longest.

# --- Energy: how a pig spreads its effort over the track ----------------------

# (share of the track where the pace changes, pace before it, pace after it).
# Every shape takes about the same time over the whole track; they just race differently.
PACE_BY_ENERGY = {
    "steady": (0.5, 1.0, 1.0),
    "quick_start": (0.4, 1.08, 0.95),
    "strong_finish": (0.6, 0.95, 1.08),
    "fades": (0.5, 1.05, 0.95),
}

# The kinds of pause: the pig trips, stops to sniff something, or dozes off.
TRIP = "trip"
SNIFF = "sniff"
SLEEP = "sleep"
PAUSE_STEPS_BY_KIND = {TRIP: (8, 15), SNIFF: (8, 15), SLEEP: (25, 40)}


@dataclass(frozen=True)
class RunningNumbers:
    """What a pig's traits mean on the track."""

    top_speed: float
    speed_up_per_step: float
    trip_chance_per_step: float
    sniff_chance_per_step: float
    sleep_chance_per_step: float
    energy: str


@dataclass(frozen=True)
class Pause:
    """A pig stopped for a moment: it tripped (`trip`), stopped to sniff (`sniff`) or dozed off (`sleep`)."""

    pig_index: int
    kind: str
    start_step: int
    end_step: int


@dataclass(frozen=True)
class RaceResult:
    # Pig indexes in the order they finished, first place first.
    finish_order: list[int]
    # One row per step, starting with everyone on the start line: each pig's position
    # on the track (0 to TRACK_LENGTH), rounded to whole units.
    frames: list[list[int]]
    pauses: list[Pause]


@dataclass
class PigOnTrack:
    """A pig's state while the race runs."""

    numbers: RunningNumbers
    form: float
    position: float = 0.0
    speed: float = 0.0
    pause_steps_left: int = 0
    # When it crossed the finish line, in steps (with a fraction for the exact moment).
    finish_time: float | None = None

    @property
    def is_finished(self) -> bool:
        return self.finish_time is not None


def running_numbers(traits: PigTraits) -> RunningNumbers:
    """Turn a pig's traits into its running numbers."""
    stride = STRIDE_BY_LEG_LENGTH[traits["leg_length"]] + STRIDE_BONUS_BY_LEG_SLOPE[traits["leg_slope"]]
    push = PUSH_BY_LEG_THICKNESS[traits["leg_thickness"]]

    weight_points = 0
    for gene_name, points_by_option in WEIGHT_POINTS.items():
        weight_points += points_by_option[traits[gene_name]]
    weight_factor = 1 - SPEED_LOST_PER_WEIGHT_POINT * weight_points

    top_speed = stride * push * weight_factor
    speed_up_per_step = top_speed * SPEED_UP_SHARE_PER_STEP * push

    balance_points = 0
    for gene_name, points_by_option in BALANCE_POINTS.items():
        balance_points += points_by_option[traits[gene_name]]
    trips_per_second = (
        TRIPS_PER_SECOND_AT_ZERO_BALANCE - TRIPS_PER_SECOND_SAVED_PER_BALANCE_POINT * balance_points
    )
    trips_per_second = min(max(trips_per_second, FEWEST_TRIPS_PER_SECOND), MOST_TRIPS_PER_SECOND)

    sniffs_per_second = SNIFFS_PER_SECOND_BY_FOCUS[traits["focus"]]
    sleeps_per_second = SLEEPS_PER_SECOND_BY_EYES[traits["eyes"]]

    return RunningNumbers(
        top_speed=top_speed,
        speed_up_per_step=speed_up_per_step,
        trip_chance_per_step=trips_per_second / STEPS_PER_SECOND,
        sniff_chance_per_step=sniffs_per_second / STEPS_PER_SECOND,
        sleep_chance_per_step=sleeps_per_second / STEPS_PER_SECOND,
        energy=traits["energy"],
    )


def pace_at(energy: str, position: float) -> float:
    """How hard a pig runs at this point of the track, by its energy."""
    pace_changes_at, pace_before, pace_after = PACE_BY_ENERGY[energy]
    share_of_track_done = position / TRACK_LENGTH
    if share_of_track_done < pace_changes_at:
        return pace_before
    return pace_after


def run_race(pigs: list[PigTraits], seed: str) -> RaceResult:
    """Race the pigs. The same pigs and seed always give the same race."""
    randomizer = random.Random(seed)
    pigs_on_track = [
        PigOnTrack(numbers=running_numbers(traits), form=randomizer.uniform(LOWEST_FORM, HIGHEST_FORM))
        for traits in pigs
    ]

    frames = [[0 for _pig in pigs_on_track]]
    pauses: list[Pause] = []
    for step in range(1, LONGEST_RACE_STEPS + 1):
        for pig_index, pig in enumerate(pigs_on_track):
            pause = move_pig_one_step(pig, pig_index, step, randomizer)
            if pause is not None:
                pauses.append(pause)

        frames.append([round(pig.position) for pig in pigs_on_track])
        if all(pig.is_finished for pig in pigs_on_track):
            break

    return RaceResult(finish_order=finish_order(pigs_on_track), frames=frames, pauses=pauses)


def move_pig_one_step(pig: PigOnTrack, pig_index: int, step: int, randomizer: random.Random) -> Pause | None:
    """Move one pig for one step. Returns a Pause if it trips, stops to sniff or dozes off right now."""
    if pig.is_finished:
        return None
    if pig.pause_steps_left > 0:
        pig.pause_steps_left -= 1
        return None

    # A wobbly pig can trip, a curious one can stop to sniff something, and a sleepy one
    # can doze off.
    pause_kind = None
    if randomizer.random() < pig.numbers.trip_chance_per_step:
        pause_kind = TRIP
    elif randomizer.random() < pig.numbers.sniff_chance_per_step:
        pause_kind = SNIFF
    elif randomizer.random() < pig.numbers.sleep_chance_per_step:
        pause_kind = SLEEP
    if pause_kind is not None:
        shortest_steps, longest_steps = PAUSE_STEPS_BY_KIND[pause_kind]
        pause_steps = randomizer.randint(shortest_steps, longest_steps)
        pig.speed = 0.0
        pig.pause_steps_left = pause_steps - 1
        return Pause(pig_index=pig_index, kind=pause_kind, start_step=step, end_step=step + pause_steps)

    wobble = randomizer.uniform(LOWEST_WOBBLE, HIGHEST_WOBBLE)
    target_speed = pig.numbers.top_speed * pig.form * pace_at(pig.numbers.energy, pig.position) * wobble
    pig.speed = min(pig.speed + pig.numbers.speed_up_per_step, target_speed)

    new_position = pig.position + pig.speed
    if new_position < TRACK_LENGTH:
        pig.position = new_position
        return None

    # The exact moment it crossed the line, so two pigs finishing in the same step
    # still finish in the right order.
    share_of_step_used = (TRACK_LENGTH - pig.position) / pig.speed
    pig.finish_time = step - 1 + share_of_step_used
    pig.position = TRACK_LENGTH
    return None


def finish_order(pigs_on_track: list[PigOnTrack]) -> list[int]:
    """
    Pigs that crossed the line, earliest first, then any still running, furthest first.
    An exact tie goes to the pig listed first: it never really happens with these numbers.
    """
    finished: list[tuple[float, int]] = []
    still_running: list[tuple[float, int]] = []
    for pig_index, pig in enumerate(pigs_on_track):
        if pig.finish_time is not None:
            finished.append((pig.finish_time, pig_index))
        else:
            distance_left = TRACK_LENGTH - pig.position
            still_running.append((distance_left, pig_index))

    finished.sort()
    still_running.sort()
    finished_indexes = [pig_index for _finish_time, pig_index in finished]
    still_running_indexes = [pig_index for _distance_left, pig_index in still_running]
    return finished_indexes + still_running_indexes

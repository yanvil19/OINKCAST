/**
 * What a pig is doing at a moment of the replay (MINIGAMES.md section 3, "Replay"). Pauses
 * aren't written out: the pig acts them out. A trip tips it forward onto its snout and back up,
 * a sniff puts its head down, and a nap lays it down with its eyes shut and a "zZZ" above it.
 *
 * Everything follows the replay clock (in steps), so skipping and watching again show the same.
 */
import type { PigPose } from "./drawPig";
import type { PigPause } from "./pigRaceReplay";

// A trip: the pig tips forward onto its snout, stays down a moment, then gets back up.
// 30 degrees: any more and the back of a long, tall pig would rise out of its lane.
const TRIP_TILT_DEGREES = 30;
const TRIP_FALL_STEPS = 2;
const TRIP_GET_UP_STEPS = 3;

// A nap: the pig lies down, then shuts its eyes, then the "zZZ" letters appear one by one.
// Just before it gets up, it opens its eyes again.
const STEPS_BEFORE_EYES_SHUT = 4;
const STEPS_AWAKE_BEFORE_GETTING_UP = 4;
const STEPS_PER_SLEEP_LETTER = 4;
// How many letters show, one entry per STEPS_PER_SLEEP_LETTER, then it starts over: none,
// "z", "zZ", "zZZ", and "zZZ" again for a beat.
const SLEEP_LETTER_COUNTS = [0, 1, 2, 3, 3];

export type PigAction = {
  pose: PigPose;
  /** How far the pig is tipped forward onto its snout, in degrees. 0 while it's upright. */
  tiltDegrees: number;
  /** How many letters of "zZZ" show above a sleeping pig, 0 to 3. */
  sleepLetterCount: number;
};

const STANDING_STILL: PigAction = { pose: "standing", tiltDegrees: 0, sleepLetterCount: 0 };

/**
 * What the pig does at `step` (with a fraction between steps): runs, acts out `pause`, or
 * stands still once it has crossed the finish line.
 */
export function pigActionAt(pause: PigPause | null, step: number, hasFinished: boolean): PigAction {
  if (hasFinished) {
    return STANDING_STILL;
  }
  if (pause === null) {
    // Legs swing every step while running.
    const pose = Math.floor(step) % 2 === 0 ? "reaching" : "pushing";
    return { pose, tiltDegrees: 0, sleepLetterCount: 0 };
  }

  const stepsIntoPause = step - pause.startStep;
  const stepsLeftInPause = pause.endStep - step;
  if (pause.kind === "trip") {
    return { pose: "standing", tiltDegrees: tripTilt(stepsIntoPause, stepsLeftInPause), sleepLetterCount: 0 };
  }
  if (pause.kind === "sniff") {
    return { pose: "sniffing", tiltDegrees: 0, sleepLetterCount: 0 };
  }
  return napAction(stepsIntoPause, stepsLeftInPause);
}

/** Tips over quickly, stays down, and gets up a little slower. */
function tripTilt(stepsIntoPause: number, stepsLeftInPause: number): number {
  if (stepsIntoPause < TRIP_FALL_STEPS) {
    return (TRIP_TILT_DEGREES * stepsIntoPause) / TRIP_FALL_STEPS;
  }
  if (stepsLeftInPause < TRIP_GET_UP_STEPS) {
    return (TRIP_TILT_DEGREES * stepsLeftInPause) / TRIP_GET_UP_STEPS;
  }
  return TRIP_TILT_DEGREES;
}

function napAction(stepsIntoPause: number, stepsLeftInPause: number): PigAction {
  const isAwake =
    stepsIntoPause < STEPS_BEFORE_EYES_SHUT || stepsLeftInPause <= STEPS_AWAKE_BEFORE_GETTING_UP;
  if (isAwake) {
    return { pose: "lying", tiltDegrees: 0, sleepLetterCount: 0 };
  }

  const stepsAsleep = stepsIntoPause - STEPS_BEFORE_EYES_SHUT;
  const letterTurn = Math.floor(stepsAsleep / STEPS_PER_SLEEP_LETTER) % SLEEP_LETTER_COUNTS.length;
  const sleepLetterCount = SLEEP_LETTER_COUNTS[letterTurn] ?? 0;
  return { pose: "sleeping", tiltDegrees: 0, sleepLetterCount };
}

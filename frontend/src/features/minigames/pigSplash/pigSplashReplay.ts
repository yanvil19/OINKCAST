/**
 * A pig splash replay (MINIGAMES.md section 4, "Replay"): every glass at each step of the splash,
 * saved by the server when it ran it. The app only plays it back; the server decided the result.
 *
 * The app adds the moments around it: the pigs wait above their glasses, all drop at the same
 * time, and at the end the first glass spills over.
 */
import { isRecord } from "../../../api/client";
import { isListOfWholeNumbers, isWholeNumber } from "../wholeNumbers";

export const WAITING_MILLISECONDS = 1_200;
export const FALLING_MILLISECONDS = 500;
export const SPILLING_MILLISECONDS = 2_500;

const ACTION_KINDS = ["kick", "sip"] as const;
export type PigActionKind = (typeof ACTION_KINDS)[number];

/** A pig doing something in its glass: kicking its legs, or sipping some of the water. */
export type SplashAction = {
  pigIndex: number;
  kind: PigActionKind;
  /** The first step it does it. */
  startStep: number;
  /** The step it's done. */
  endStep: number;
};

/** One pig's glass at one moment. */
export type Glass = {
  /** How high the water is: `brimLevel` when the glass is full to the brim. */
  level: number;
  /** How deep the pig is: 0 just touches the water, 1 is up to its neck. */
  depthShare: number;
  /** How much air is left in its floatie, from 0 to 1. */
  airShare: number;
};

export type PigSplashReplay = {
  brimLevel: number;
  /** The water level before the pigs drop. */
  startLevel: number;
  stepsPerSecond: number;
  /** The pig whose glass overflowed first (answer order). */
  overflowPigIndex: number;
  /** One row per step, starting as the pigs touch the water: each pig's glass. */
  frames: Glass[][];
  actions: SplashAction[];
  /** For each pig's glass, the steps when a drip from its faucet lands in it. */
  dripSteps: number[][];
};

/** Where in the replay we are: what the pigs do, and how far along that is. */
export type SplashMoment = {
  phase: "waiting" | "falling" | "floating" | "spilling";
  /** How far through this phase, from 0 to 1. */
  shareOfPhase: number;
  /** The step of the splash, with a fraction between steps. 0 until the pigs touch the water. */
  step: number;
};

function readGlass(value: unknown): Glass | null {
  if (!isListOfWholeNumbers(value)) {
    return null;
  }
  const [level, depthPercent, airPercent] = value;
  if (level === undefined || depthPercent === undefined || airPercent === undefined) {
    return null;
  }
  return { level, depthShare: depthPercent / 100, airShare: airPercent / 100 };
}

function readFrame(value: unknown, pigCount: number): Glass[] | null {
  if (!Array.isArray(value) || value.length !== pigCount) {
    return null;
  }
  const glasses: Glass[] = [];
  for (const glassValue of value) {
    const glass = readGlass(glassValue);
    if (glass === null) {
      return null;
    }
    glasses.push(glass);
  }
  return glasses;
}

function readAction(value: unknown): SplashAction | null {
  if (!isRecord(value)) {
    return null;
  }
  const { pig_index, kind, start_step, end_step } = value;
  if (!isWholeNumber(pig_index) || !isWholeNumber(start_step) || !isWholeNumber(end_step)) {
    return null;
  }
  const actionKind = ACTION_KINDS.find((knownKind) => knownKind === kind);
  if (actionKind === undefined) {
    return null;
  }
  return { pigIndex: pig_index, kind: actionKind, startStep: start_step, endStep: end_step };
}

function readDripSteps(value: unknown, pigCount: number): number[][] | null {
  if (!Array.isArray(value) || value.length !== pigCount) {
    return null;
  }
  const dripSteps: number[][] = [];
  for (const stepsOfOneGlass of value) {
    if (!isListOfWholeNumbers(stepsOfOneGlass)) {
      return null;
    }
    dripSteps.push(stepsOfOneGlass);
  }
  return dripSteps;
}

/**
 * The replay from the server's `outcome`, or null if it isn't a pig splash replay for `pigCount`
 * pigs (then the app shows the result without the splash).
 */
export function readPigSplashReplay(outcome: unknown, pigCount: number): PigSplashReplay | null {
  if (!isRecord(outcome)) {
    return null;
  }
  const { brim_level, start_level, steps_per_second, overflow_pig_index, frames, actions, drips } = outcome;
  if (!isWholeNumber(brim_level) || brim_level <= 0 || !isWholeNumber(start_level)) {
    return null;
  }
  if (!isWholeNumber(steps_per_second) || steps_per_second <= 0) {
    return null;
  }
  if (!isWholeNumber(overflow_pig_index) || overflow_pig_index < 0 || overflow_pig_index >= pigCount) {
    return null;
  }
  if (!Array.isArray(frames) || frames.length === 0 || !Array.isArray(actions)) {
    return null;
  }

  const readFrames: Glass[][] = [];
  for (const frame of frames) {
    const glasses = readFrame(frame, pigCount);
    if (glasses === null) {
      return null;
    }
    readFrames.push(glasses);
  }

  const readActions: SplashAction[] = [];
  for (const action of actions) {
    const readOne = readAction(action);
    if (readOne === null) {
      return null;
    }
    readActions.push(readOne);
  }

  const dripSteps = readDripSteps(drips, pigCount);
  if (dripSteps === null) {
    return null;
  }

  return {
    brimLevel: brim_level,
    startLevel: start_level,
    stepsPerSecond: steps_per_second,
    overflowPigIndex: overflow_pig_index,
    frames: readFrames,
    actions: readActions,
    dripSteps,
  };
}

/** How long the pigs float, from touching the water to the first overflow. */
function floatingMilliseconds(replay: PigSplashReplay): number {
  const lastStep = replay.frames.length - 1;
  return (lastStep / replay.stepsPerSecond) * 1000;
}

/** How long the whole replay takes, from the pigs waiting to the water spilled on the table. */
export function splashDurationMilliseconds(replay: PigSplashReplay): number {
  return WAITING_MILLISECONDS + FALLING_MILLISECONDS + floatingMilliseconds(replay) + SPILLING_MILLISECONDS;
}

/** Where the replay is after `elapsedMilliseconds`. */
export function splashMomentAt(replay: PigSplashReplay, elapsedMilliseconds: number): SplashMoment {
  if (elapsedMilliseconds < WAITING_MILLISECONDS) {
    return { phase: "waiting", shareOfPhase: elapsedMilliseconds / WAITING_MILLISECONDS, step: 0 };
  }

  const fallingElapsed = elapsedMilliseconds - WAITING_MILLISECONDS;
  if (fallingElapsed < FALLING_MILLISECONDS) {
    return { phase: "falling", shareOfPhase: fallingElapsed / FALLING_MILLISECONDS, step: 0 };
  }

  const floatingElapsed = fallingElapsed - FALLING_MILLISECONDS;
  const floatingLength = floatingMilliseconds(replay);
  if (floatingElapsed < floatingLength) {
    const step = (floatingElapsed / 1000) * replay.stepsPerSecond;
    return { phase: "floating", shareOfPhase: floatingElapsed / floatingLength, step };
  }

  const spillingElapsed = floatingElapsed - floatingLength;
  const shareSpilled = Math.min(spillingElapsed / SPILLING_MILLISECONDS, 1);
  return { phase: "spilling", shareOfPhase: shareSpilled, step: replay.frames.length - 1 };
}

/**
 * A pig's glass at `step`. Between two saved steps it's in between, so the water and the pig
 * glide instead of jumping.
 */
export function glassAt(replay: PigSplashReplay, pigIndex: number, step: number): Glass {
  const stepBefore = Math.floor(step);
  const stepAfter = Math.min(stepBefore + 1, replay.frames.length - 1);
  const dryGlass: Glass = { level: replay.startLevel, depthShare: 0, airShare: 1 };
  const before = replay.frames[stepBefore]?.[pigIndex] ?? dryGlass;
  const after = replay.frames[stepAfter]?.[pigIndex] ?? before;
  const shareOfStep = step - stepBefore;
  return {
    level: before.level + (after.level - before.level) * shareOfStep,
    depthShare: before.depthShare + (after.depthShare - before.depthShare) * shareOfStep,
    airShare: before.airShare + (after.airShare - before.airShare) * shareOfStep,
  };
}

/** What a pig is doing at `step`, or null while it only floats. */
export function actionAt(replay: PigSplashReplay, pigIndex: number, step: number): SplashAction | null {
  const action = replay.actions.find(
    (candidate) => candidate.pigIndex === pigIndex && step >= candidate.startStep && step < candidate.endStep,
  );
  return action ?? null;
}

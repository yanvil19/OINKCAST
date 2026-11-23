/**
 * A pig race replay (MINIGAMES.md section 3, "Replay"): every pig's place on the track at each
 * step of the race, saved by the server when it ran the race. The app only plays it back; the
 * server decided the result.
 */
import { isRecord } from "../../../api/client";

const PAUSE_KINDS = ["trip", "sniff", "sleep"] as const;
export type PigPauseKind = (typeof PAUSE_KINDS)[number];

/** A pig stopped for a moment: it tripped, stopped to sniff something, or dozed off. */
export type PigPause = {
  pigIndex: number;
  kind: PigPauseKind;
  /** The first step it stands still. */
  startStep: number;
  /** The step it runs again. */
  endStep: number;
};

export type PigRaceReplay = {
  trackLength: number;
  stepsPerSecond: number;
  /** Pig indexes (answer order) in the order they finished, first place first. */
  finishOrder: number[];
  /** One row per step, starting on the start line: each pig's distance along the track. */
  frames: number[][];
  pauses: PigPause[];
};

function isWholeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function isListOfWholeNumbers(value: unknown): value is number[] {
  return Array.isArray(value) && value.every(isWholeNumber);
}

function readPause(value: unknown): PigPause | null {
  if (!isRecord(value)) {
    return null;
  }
  const { pig_index, kind, start_step, end_step } = value;
  if (!isWholeNumber(pig_index) || !isWholeNumber(start_step) || !isWholeNumber(end_step)) {
    return null;
  }
  const pauseKind = PAUSE_KINDS.find((knownKind) => knownKind === kind);
  if (pauseKind === undefined) {
    return null;
  }
  return { pigIndex: pig_index, kind: pauseKind, startStep: start_step, endStep: end_step };
}

/**
 * The replay from the server's `outcome`, or null if it isn't a pig race replay for `pigCount`
 * pigs (then the app shows the result without the race).
 */
export function readPigRaceReplay(outcome: unknown, pigCount: number): PigRaceReplay | null {
  if (!isRecord(outcome)) {
    return null;
  }
  const { track_length, steps_per_second, finish_order, frames, pauses } = outcome;
  if (!isWholeNumber(track_length) || track_length <= 0) {
    return null;
  }
  if (!isWholeNumber(steps_per_second) || steps_per_second <= 0) {
    return null;
  }
  if (!isListOfWholeNumbers(finish_order) || finish_order.length !== pigCount) {
    return null;
  }
  if (!Array.isArray(frames) || frames.length === 0 || !Array.isArray(pauses)) {
    return null;
  }

  const readFrames: number[][] = [];
  for (const frame of frames) {
    if (!isListOfWholeNumbers(frame) || frame.length !== pigCount) {
      return null;
    }
    readFrames.push(frame);
  }

  const readPauses: PigPause[] = [];
  for (const pause of pauses) {
    const readOne = readPause(pause);
    if (readOne === null) {
      return null;
    }
    readPauses.push(readOne);
  }

  return {
    trackLength: track_length,
    stepsPerSecond: steps_per_second,
    finishOrder: finish_order,
    frames: readFrames,
    pauses: readPauses,
  };
}

/** How long the race takes to play back, from the start to the last pig over the line. */
export function raceDurationMilliseconds(replay: PigRaceReplay): number {
  const lastStep = replay.frames.length - 1;
  return (lastStep / replay.stepsPerSecond) * 1000;
}

/** The step the race is at after `elapsedMilliseconds`, with a fraction between steps. */
export function stepAt(replay: PigRaceReplay, elapsedMilliseconds: number): number {
  const lastStep = replay.frames.length - 1;
  const step = (elapsedMilliseconds / 1000) * replay.stepsPerSecond;
  return Math.min(Math.max(step, 0), lastStep);
}

/**
 * How far along the track a pig is at `step`: 0 on the start line, 1 at the finish. Between two
 * saved steps it's in between, so the pig glides instead of jumping.
 */
export function shareOfTrackAt(replay: PigRaceReplay, pigIndex: number, step: number): number {
  const stepBefore = Math.floor(step);
  const stepAfter = Math.min(stepBefore + 1, replay.frames.length - 1);
  const positionBefore = replay.frames[stepBefore]?.[pigIndex] ?? 0;
  const positionAfter = replay.frames[stepAfter]?.[pigIndex] ?? positionBefore;
  const shareOfStep = step - stepBefore;
  const position = positionBefore + (positionAfter - positionBefore) * shareOfStep;
  return Math.min(position / replay.trackLength, 1);
}

/** The pause a pig is in at `step`, or null while it's running (or done). */
export function pauseAt(replay: PigRaceReplay, pigIndex: number, step: number): PigPause | null {
  const pause = replay.pauses.find(
    (candidate) => candidate.pigIndex === pigIndex && step >= candidate.startStep && step < candidate.endStep,
  );
  return pause ?? null;
}

/** 1 for the first pig over the line, 2 for the next, and so on. */
export function placeOf(replay: PigRaceReplay, pigIndex: number): number {
  return replay.finishOrder.indexOf(pigIndex) + 1;
}

/** "1st", "2nd", "3rd", "4th"... (up to the 10 answers a prediction can have). */
export function describePlace(place: number): string {
  if (place === 1) {
    return "1st";
  }
  if (place === 2) {
    return "2nd";
  }
  if (place === 3) {
    return "3rd";
  }
  return `${place}th`;
}

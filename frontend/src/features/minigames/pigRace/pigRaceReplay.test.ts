import { describe, expect, it } from "vitest";

import {
  describePlace,
  pauseAt,
  placeOf,
  raceDurationMilliseconds,
  readPigRaceReplay,
  shareOfTrackAt,
  stepAt,
  type PigRaceReplay,
} from "./pigRaceReplay";

/** Two pigs: pig 1 crosses the line first, pig 0 trips on step 1. */
function sampleOutcome(): Record<string, unknown> {
  return {
    track_length: 1_000,
    steps_per_second: 10,
    finish_order: [1, 0],
    frames: [
      [0, 0],
      [400, 500],
      [400, 1_000],
      [1_000, 1_000],
    ],
    pauses: [{ pig_index: 0, kind: "trip", start_step: 1, end_step: 3 }],
  };
}

function sampleReplay(): PigRaceReplay {
  const replay = readPigRaceReplay(sampleOutcome(), 2);
  if (replay === null) {
    throw new Error("The sample outcome should be a pig race replay.");
  }
  return replay;
}

describe("readPigRaceReplay", () => {
  it("reads the server's race", () => {
    const replay = sampleReplay();

    expect(replay.finishOrder).toEqual([1, 0]);
    expect(replay.pauses).toEqual([{ pigIndex: 0, kind: "trip", startStep: 1, endStep: 3 }]);
  });

  it("refuses a race for a different number of pigs", () => {
    expect(readPigRaceReplay(sampleOutcome(), 3)).toBeNull();
  });

  it("refuses anything that isn't a race", () => {
    expect(readPigRaceReplay(null, 2)).toBeNull();
    expect(readPigRaceReplay({ ...sampleOutcome(), frames: [[0, "far"]] }, 2)).toBeNull();
    expect(readPigRaceReplay({ ...sampleOutcome(), pauses: [{ pig_index: 0, kind: "nap" }] }, 2)).toBeNull();
  });
});

describe("playing back a race", () => {
  it("lasts from the start to the last saved step", () => {
    expect(raceDurationMilliseconds(sampleReplay())).toBe(300);
  });

  it("stays between the first and last step", () => {
    const replay = sampleReplay();

    expect(stepAt(replay, -50)).toBe(0);
    expect(stepAt(replay, 150)).toBe(1.5);
    expect(stepAt(replay, 10_000)).toBe(3);
  });

  it("glides a pig between two saved steps", () => {
    const replay = sampleReplay();

    expect(shareOfTrackAt(replay, 1, 0.5)).toBe(0.25);
    expect(shareOfTrackAt(replay, 1, 3)).toBe(1);
  });

  it("knows when a pig is in a pause", () => {
    const replay = sampleReplay();

    expect(pauseAt(replay, 0, 0.5)).toBeNull();
    expect(pauseAt(replay, 0, 2)?.kind).toBe("trip");
    expect(pauseAt(replay, 0, 3)).toBeNull();
    expect(pauseAt(replay, 1, 2)).toBeNull();
  });

  it("gives each pig its place", () => {
    const replay = sampleReplay();

    expect(placeOf(replay, 1)).toBe(1);
    expect(placeOf(replay, 0)).toBe(2);
  });
});

describe("describePlace", () => {
  it("says places the short way", () => {
    expect([1, 2, 3, 4, 10].map(describePlace)).toEqual(["1st", "2nd", "3rd", "4th", "10th"]);
  });
});

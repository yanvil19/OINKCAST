import { describe, expect, it } from "vitest";

import { pigActionAt } from "./pigAction";
import type { PigPause } from "./pigRaceReplay";

const TRIP: PigPause = { pigIndex: 0, kind: "trip", startStep: 10, endStep: 20 };
const SNIFF: PigPause = { pigIndex: 0, kind: "sniff", startStep: 10, endStep: 20 };
const NAP: PigPause = { pigIndex: 0, kind: "sleep", startStep: 10, endStep: 40 };

describe("pigActionAt", () => {
  it("swings the legs while the pig runs", () => {
    expect(pigActionAt(null, 4, false).pose).toBe("reaching");
    expect(pigActionAt(null, 5.5, false).pose).toBe("pushing");
  });

  it("stands still once the pig has crossed the finish line", () => {
    expect(pigActionAt(null, 5, true)).toEqual({ pose: "standing", tiltDegrees: 0, sleepLetterCount: 0 });
  });

  it("tips a pig that trips forward onto its snout, then back up", () => {
    const tiltAt = (step: number) => pigActionAt(TRIP, step, false).tiltDegrees;

    expect(tiltAt(10)).toBe(0);
    expect(tiltAt(11)).toBeGreaterThan(0);
    expect(tiltAt(15)).toBe(30);
    expect(tiltAt(18.5)).toBeLessThan(30);
    expect(tiltAt(19.99)).toBeCloseTo(0, 0);
    expect(pigActionAt(TRIP, 15, false).pose).toBe("standing");
  });

  it("puts the head down to sniff", () => {
    expect(pigActionAt(SNIFF, 15, false)).toEqual({ pose: "sniffing", tiltDegrees: 0, sleepLetterCount: 0 });
  });

  it("lies down first, then shuts its eyes, then shows the zZZ one letter at a time", () => {
    const napAt = (step: number) => pigActionAt(NAP, step, false);

    expect(napAt(11)).toMatchObject({ pose: "lying", sleepLetterCount: 0 });
    expect(napAt(15)).toMatchObject({ pose: "sleeping", sleepLetterCount: 0 });
    expect(napAt(19)).toMatchObject({ pose: "sleeping", sleepLetterCount: 1 });
    expect(napAt(23)).toMatchObject({ pose: "sleeping", sleepLetterCount: 2 });
    expect(napAt(27)).toMatchObject({ pose: "sleeping", sleepLetterCount: 3 });
  });

  it("opens its eyes just before it gets up from a nap", () => {
    expect(pigActionAt(NAP, 38, false)).toMatchObject({ pose: "lying", sleepLetterCount: 0 });
  });
});

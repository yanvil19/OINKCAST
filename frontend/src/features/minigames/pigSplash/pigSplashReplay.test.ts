import { describe, expect, it } from "vitest";

import {
  actionAt,
  FALLING_MILLISECONDS,
  glassAt,
  readPigSplashReplay,
  SPILLING_MILLISECONDS,
  splashDurationMilliseconds,
  splashMomentAt,
  WAITING_MILLISECONDS,
  type PigSplashReplay,
} from "./pigSplashReplay";

const TOUCH_WATER_MILLISECONDS = WAITING_MILLISECONDS + FALLING_MILLISECONDS;

/** Two pigs: pig 1's glass overflows first, pig 0 kicks on step 1, and both faucets drip. */
function sampleOutcome(): Record<string, unknown> {
  return {
    brim_level: 1_000,
    start_level: 600,
    steps_per_second: 10,
    overflow_pig_index: 1,
    frames: [
      [
        [600, 0, 100],
        [600, 0, 100],
      ],
      [
        [700, 40, 90],
        [800, 60, 80],
      ],
      [
        [740, 50, 80],
        [1_000, 90, 60],
      ],
    ],
    actions: [{ pig_index: 0, kind: "kick", start_step: 1, end_step: 2 }],
    drips: [[2], [1, 2]],
  };
}

function sampleReplay(): PigSplashReplay {
  const replay = readPigSplashReplay(sampleOutcome(), 2);
  if (replay === null) {
    throw new Error("The sample outcome should be a pig splash replay.");
  }
  return replay;
}

describe("readPigSplashReplay", () => {
  it("reads the server's splash", () => {
    const replay = sampleReplay();

    expect(replay.overflowPigIndex).toBe(1);
    expect(replay.frames[1]?.[0]).toEqual({ level: 700, depthShare: 0.4, airShare: 0.9 });
    expect(replay.actions).toEqual([{ pigIndex: 0, kind: "kick", startStep: 1, endStep: 2 }]);
    expect(replay.dripSteps).toEqual([[2], [1, 2]]);
  });

  it("refuses a splash for a different number of pigs", () => {
    expect(readPigSplashReplay(sampleOutcome(), 3)).toBeNull();
  });

  it("refuses a first pig that isn't in the splash", () => {
    expect(readPigSplashReplay({ ...sampleOutcome(), overflow_pig_index: 2 }, 2)).toBeNull();
    expect(readPigSplashReplay({ ...sampleOutcome(), overflow_pig_index: -1 }, 2)).toBeNull();
  });

  it("refuses anything that isn't a splash", () => {
    const brokenGlass = [[[600, 0, 100], [600]]];
    const unknownAction = [{ pig_index: 0, kind: "nap", start_step: 1, end_step: 2 }];

    expect(readPigSplashReplay(null, 2)).toBeNull();
    expect(readPigSplashReplay({ ...sampleOutcome(), frames: [] }, 2)).toBeNull();
    expect(readPigSplashReplay({ ...sampleOutcome(), frames: brokenGlass }, 2)).toBeNull();
    expect(readPigSplashReplay({ ...sampleOutcome(), actions: unknownAction }, 2)).toBeNull();
  });

  it("refuses a splash without a faucet for every glass", () => {
    expect(readPigSplashReplay({ ...sampleOutcome(), drips: undefined }, 2)).toBeNull();
    expect(readPigSplashReplay({ ...sampleOutcome(), drips: [[1]] }, 2)).toBeNull();
    expect(readPigSplashReplay({ ...sampleOutcome(), drips: [[1], ["soon"]] }, 2)).toBeNull();
  });
});

describe("playing back a splash", () => {
  it("lasts from the pigs waiting to the water spilled on the table", () => {
    const floatingMilliseconds = 200;

    expect(splashDurationMilliseconds(sampleReplay())).toBe(
      TOUCH_WATER_MILLISECONDS + floatingMilliseconds + SPILLING_MILLISECONDS,
    );
  });

  it("waits, drops, floats, then spills", () => {
    const replay = sampleReplay();
    const phaseAt = (milliseconds: number) => splashMomentAt(replay, milliseconds).phase;

    expect(phaseAt(0)).toBe("waiting");
    expect(phaseAt(WAITING_MILLISECONDS)).toBe("falling");
    expect(phaseAt(TOUCH_WATER_MILLISECONDS)).toBe("floating");
    expect(phaseAt(TOUCH_WATER_MILLISECONDS + 200)).toBe("spilling");
  });

  it("only counts steps once the pigs touch the water", () => {
    const replay = sampleReplay();
    const stepAt = (milliseconds: number) => splashMomentAt(replay, milliseconds).step;

    expect(stepAt(WAITING_MILLISECONDS)).toBe(0);
    expect(stepAt(TOUCH_WATER_MILLISECONDS)).toBe(0);
    expect(stepAt(TOUCH_WATER_MILLISECONDS + 100)).toBe(1);
  });

  it("stays at the end once it's over", () => {
    expect(splashMomentAt(sampleReplay(), 60_000)).toEqual({
      phase: "spilling",
      shareOfPhase: 1,
      step: 2,
    });
  });

  it("glides the water and the pig between two saved steps", () => {
    const glass = glassAt(sampleReplay(), 0, 0.5);

    expect(glass.level).toBe(650);
    expect(glass.depthShare).toBeCloseTo(0.2);
    expect(glass.airShare).toBeCloseTo(0.95);
  });

  it("knows when a pig is kicking", () => {
    const replay = sampleReplay();

    expect(actionAt(replay, 0, 0.5)).toBeNull();
    expect(actionAt(replay, 0, 1.5)?.kind).toBe("kick");
    expect(actionAt(replay, 0, 2)).toBeNull();
    expect(actionAt(replay, 1, 1.5)).toBeNull();
  });
});

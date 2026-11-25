import { describe, expect, it } from "vitest";

import {
  BRIM_ROW,
  DRIP_COLUMN,
  DRIP_WIDTH,
  FLOOR_ROW,
  glassPictureAt,
  INSIDE_LEFT_COLUMN,
  INSIDE_WIDTH,
  SPOUT_ROW,
} from "./glassPicture";
import type { Glass, PigSplashReplay, SplashAction, SplashMoment } from "./pigSplashReplay";

const BODY_ROWS = 10;
const OTHER_PIG = 0;
const OVERFLOWING_PIG = 1;
const LAST_STEP = 20;
const DROP_WIDTH = 2;

type SampleReplay = {
  actions?: SplashAction[];
  dripSteps?: number[][];
};

/** Two pigs that float half deep until the last step, when pig 1's glass overflows. */
function sampleReplay({ actions = [], dripSteps = [[], []] }: SampleReplay = {}): PigSplashReplay {
  const touchingWater: Glass = { level: 600, depthShare: 0, airShare: 1 };
  const halfDeep: Glass = { level: 760, depthShare: 0.5, airShare: 0.85 };
  const almostFull: Glass = { ...halfDeep, level: 999 };
  const overflowing: Glass = { level: 1_000, depthShare: 0.9, airShare: 0.2 };

  const frames: Glass[][] = [[touchingWater, touchingWater]];
  while (frames.length < LAST_STEP) {
    frames.push([halfDeep, halfDeep]);
  }
  frames.push([almostFull, overflowing]);

  return {
    brimLevel: 1_000,
    startLevel: 600,
    stepsPerSecond: 10,
    overflowPigIndex: OVERFLOWING_PIG,
    frames,
    actions,
    dripSteps,
  };
}

function floatingAt(step: number): SplashMoment {
  return { phase: "floating", shareOfPhase: step / LAST_STEP, step };
}

function fallingAt(shareOfPhase: number): SplashMoment {
  return { phase: "falling", shareOfPhase, step: 0 };
}

function spillingAt(shareOfPhase: number): SplashMoment {
  return { phase: "spilling", shareOfPhase, step: LAST_STEP };
}

describe("glassPictureAt", () => {
  it("holds the pig above the glass, out of the water, before the faucet drips", () => {
    const waiting: SplashMoment = { phase: "waiting", shareOfPhase: 0.5, step: 0 };

    const picture = glassPictureAt(sampleReplay(), OTHER_PIG, waiting, BODY_ROWS);

    expect(picture.feetRow).toBeLessThan(BRIM_ROW);
    expect(picture.waterRow).toBeGreaterThan(BRIM_ROW);
    expect(picture).toMatchObject({ isDripForming: true, dripRows: [] });
  });

  it("drips from the spout down to the water, then makes a ring on it", () => {
    const replay = sampleReplay({ dripSteps: [[16], []] });
    const pictureAt = (step: number) => glassPictureAt(replay, OTHER_PIG, floatingAt(step), BODY_ROWS);

    expect(pictureAt(8)).toMatchObject({ isDripForming: true, dripRows: [], rippleWidth: 0 });
    expect(pictureAt(11)).toMatchObject({ isDripForming: false, dripRows: [SPOUT_ROW] });
    const [halfwayRow] = pictureAt(13.5).dripRows;
    expect(halfwayRow).toBeGreaterThan(SPOUT_ROW);
    expect(halfwayRow).toBeLessThan(pictureAt(13.5).waterRow);
    expect(pictureAt(16)).toMatchObject({ dripRows: [], rippleWidth: DRIP_WIDTH });
    expect(pictureAt(19)).toMatchObject({ rippleWidth: 0 });
  });

  it("only drips into the glass under the faucet", () => {
    const replay = sampleReplay({ dripSteps: [[], [16]] });

    const picture = glassPictureAt(replay, OTHER_PIG, floatingAt(14), BODY_ROWS);

    expect(picture).toMatchObject({ dripRows: [], rippleWidth: 0 });
  });

  it("puts the faucet's spout over the inside of the glass", () => {
    expect(DRIP_COLUMN).toBeGreaterThanOrEqual(INSIDE_LEFT_COLUMN);
    expect(DRIP_COLUMN + DRIP_WIDTH).toBeLessThanOrEqual(INSIDE_LEFT_COLUMN + INSIDE_WIDTH);
  });

  it.each([0, 0.5, 1])("drops every pig at the same time (%s of the way)", (shareOfPhase) => {
    const replay = sampleReplay();
    const moment = fallingAt(shareOfPhase);

    const onePig = glassPictureAt(replay, OTHER_PIG, moment, BODY_ROWS);
    const anotherPig = glassPictureAt(replay, OVERFLOWING_PIG, moment, BODY_ROWS);

    expect(onePig.pose).toBe("falling");
    expect(onePig.feetRow).toBe(anotherPig.feetRow);
  });

  it("drops the pig down to the water", () => {
    const landed = glassPictureAt(sampleReplay(), OTHER_PIG, fallingAt(1), BODY_ROWS);

    expect(landed.feetRow).toBe(landed.waterRow);
  });

  it("floats the pig as deep as the server says", () => {
    const picture = glassPictureAt(sampleReplay(), OTHER_PIG, floatingAt(15), BODY_ROWS);

    expect(picture.feetRow).toBe(picture.waterRow + BODY_ROWS / 2);
    expect(picture.air).toBe("soft");
  });

  it("splashes waves and drops as the pig lands, inside the glass", () => {
    const picture = glassPictureAt(sampleReplay(), OTHER_PIG, floatingAt(4), BODY_ROWS);

    expect(picture.isChoppy).toBe(true);
    expect(picture.drops.length).toBeGreaterThan(0);
    for (const drop of picture.drops) {
      expect(drop.row).toBeLessThan(picture.waterRow);
      expect(drop.column).toBeGreaterThanOrEqual(INSIDE_LEFT_COLUMN);
      expect(drop.column + DROP_WIDTH).toBeLessThanOrEqual(INSIDE_LEFT_COLUMN + INSIDE_WIDTH);
    }
  });

  it("is calm while the pig only floats", () => {
    const picture = glassPictureAt(sampleReplay(), OTHER_PIG, floatingAt(15), BODY_ROWS);

    expect(picture).toMatchObject({ pose: "resting", isChoppy: false, drops: [], spilledRows: 0 });
  });

  it("swings the legs out and in, and makes waves, while the pig kicks", () => {
    const replay = sampleReplay({
      actions: [{ pigIndex: OTHER_PIG, kind: "kick", startStep: 10, endStep: 18 }],
    });
    const pictureAt = (step: number) => glassPictureAt(replay, OTHER_PIG, floatingAt(step), BODY_ROWS);

    expect(pictureAt(10)).toMatchObject({ pose: "kicking_out", isChoppy: true });
    expect(pictureAt(10.5)).toMatchObject({ pose: "kicking_in", isChoppy: true });
    expect(pictureAt(18)).toMatchObject({ pose: "resting", isChoppy: false });
  });

  it("sips through a straw without making waves", () => {
    const replay = sampleReplay({
      actions: [{ pigIndex: OTHER_PIG, kind: "sip", startStep: 10, endStep: 18 }],
    });

    const picture = glassPictureAt(replay, OTHER_PIG, floatingAt(12), BODY_ROWS);

    expect(picture).toMatchObject({ pose: "sipping", isChoppy: false });
  });

  it("only spills the first glass to overflow", () => {
    const replay = sampleReplay();

    const overflowing = glassPictureAt(replay, OVERFLOWING_PIG, spillingAt(0), BODY_ROWS);
    const almostFull = glassPictureAt(replay, OTHER_PIG, spillingAt(0), BODY_ROWS);

    expect(overflowing).toMatchObject({ pose: "cheering", waterRow: BRIM_ROW });
    expect(overflowing.spilledRows).toBeGreaterThan(0);
    expect(almostFull.spilledRows).toBe(0);
    expect(almostFull.waterRow).toBeGreaterThan(BRIM_ROW);
  });

  it("runs the spilled water down the glass, then spreads it on the table", () => {
    const replay = sampleReplay();
    const pictureAt = (share: number) =>
      glassPictureAt(replay, OVERFLOWING_PIG, spillingAt(share), BODY_ROWS);

    expect(pictureAt(0.1).puddleWidth).toBe(0);
    expect(pictureAt(0.3).spilledRows).toBeGreaterThan(pictureAt(0.1).spilledRows);
    expect(pictureAt(1).spilledRows).toBeGreaterThan(FLOOR_ROW - BRIM_ROW);
    expect(pictureAt(1).puddleWidth).toBeGreaterThan(0);
  });
});

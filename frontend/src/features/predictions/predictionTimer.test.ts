import { describe, expect, it } from "vitest";

import {
  chosenTimerSeconds,
  presetsWithinLimits,
  startingTimerDraft,
  TIMER_PRESETS,
  timerToSeconds,
} from "./predictionTimer";

const THIRTY_SECONDS = 30;
const FIVE_MINUTES = 300;
const THIRTY_MINUTES = 1_800;
const SEVEN_DAYS = 604_800;

function presetIds(presets: { id: string }[]): string[] {
  return presets.map((preset) => preset.id);
}

describe("presetsWithinLimits", () => {
  it("offers every quick timer with the default limits", () => {
    expect(presetIds(presetsWithinLimits(THIRTY_SECONDS, SEVEN_DAYS))).toEqual([
      "1m",
      "2m",
      "10m",
      "30m",
      "60m",
    ]);
  });

  it("leaves out quick timers the server wouldn't accept", () => {
    expect(presetIds(presetsWithinLimits(FIVE_MINUTES, THIRTY_MINUTES))).toEqual(["10m", "30m"]);
  });
});

describe("startingTimerDraft", () => {
  it("starts at 10 minutes", () => {
    expect(startingTimerDraft(TIMER_PRESETS).choice).toBe("10m");
  });

  it("starts at the first quick timer when 10 minutes isn't allowed", () => {
    const allowedPresets = presetsWithinLimits(THIRTY_MINUTES, SEVEN_DAYS);

    expect(startingTimerDraft(allowedPresets).choice).toBe("30m");
  });

  it("starts at Custom when no quick timer is allowed", () => {
    expect(startingTimerDraft([]).choice).toBe("custom");
  });
});

describe("chosenTimerSeconds", () => {
  it("uses the chosen quick timer", () => {
    expect(chosenTimerSeconds({ choice: "2m", customAmount: "5", customUnit: "days" })).toBe(120);
  });

  it("uses the typed amount for Custom", () => {
    expect(chosenTimerSeconds({ choice: "custom", customAmount: "3", customUnit: "hours" })).toBe(10_800);
    expect(chosenTimerSeconds({ choice: "custom", customAmount: "", customUnit: "hours" })).toBeNull();
  });
});

describe("timerToSeconds", () => {
  it("turns minutes, hours and days into seconds", () => {
    expect(timerToSeconds("15", "minutes")).toBe(900);
    expect(timerToSeconds("2", "hours")).toBe(7_200);
    expect(timerToSeconds("7", "days")).toBe(604_800);
  });

  it("gives null for anything that isn't a whole number above 0", () => {
    expect(timerToSeconds("", "minutes")).toBeNull();
    expect(timerToSeconds("0", "minutes")).toBeNull();
    expect(timerToSeconds("1.5", "hours")).toBeNull();
    expect(timerToSeconds("-3", "days")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";

import { timerToSeconds } from "./predictionTimer";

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

import { describe, expect, it } from "vitest";

import { formatTimeLeft } from "./formatTimeLeft";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe("formatTimeLeft", () => {
  it.each([
    [2 * DAY + 4 * HOUR + 30 * MINUTE, "2d 4h"],
    [5 * HOUR + 12 * MINUTE + 30 * SECOND, "5h 12m"],
    [12 * MINUTE + 5 * SECOND, "12m 5s"],
    [45 * SECOND, "45s"],
  ])("shows %i milliseconds as %s", (milliseconds, expectedText) => {
    expect(formatTimeLeft(milliseconds)).toBe(expectedText);
  });

  it("rounds a part of a second up, so it never says 0s too early", () => {
    expect(formatTimeLeft(200)).toBe("1s");
  });

  it("never counts below zero", () => {
    expect(formatTimeLeft(-5 * SECOND)).toBe("0s");
  });
});

import { describe, expect, it } from "vitest";

import { samplePrediction } from "../../test/sampleData";
import { shareOfPickTimeLeft } from "./predictionLock";

// The sample prediction was posted at 11:00 and locks at 13:00.
const POSTED_AT = Date.parse("2026-11-20T11:00:00Z");
const HALF_WAY = Date.parse("2026-11-20T12:00:00Z");
const LOCKS_AT = Date.parse("2026-11-20T13:00:00Z");

describe("shareOfPickTimeLeft", () => {
  it("goes from full when posted to empty when it locks", () => {
    const prediction = samplePrediction();

    expect(shareOfPickTimeLeft(prediction, POSTED_AT)).toBe(1);
    expect(shareOfPickTimeLeft(prediction, HALF_WAY)).toBe(0.5);
    expect(shareOfPickTimeLeft(prediction, LOCKS_AT)).toBe(0);
  });

  it("stays between empty and full when the clocks are a moment apart", () => {
    const prediction = samplePrediction();
    const oneMinute = 60 * 1000;

    expect(shareOfPickTimeLeft(prediction, POSTED_AT - oneMinute)).toBe(1);
    expect(shareOfPickTimeLeft(prediction, LOCKS_AT + oneMinute)).toBe(0);
  });
});

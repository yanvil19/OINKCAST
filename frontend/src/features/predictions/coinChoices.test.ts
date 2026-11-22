import { describe, expect, it } from "vitest";

import { chosenCoinAmount, presetsWithinPickLimit } from "./coinChoices";

describe("presetsWithinPickLimit", () => {
  it("offers only the quick amounts one pick can hold", () => {
    expect(presetsWithinPickLimit(1_000)).toEqual([50, 250, 1_000]);
    expect(presetsWithinPickLimit(50)).toEqual([50]);
    expect(presetsWithinPickLimit(10_000)).toEqual([50, 250, 1_000, 5_000]);
  });
});

describe("chosenCoinAmount", () => {
  it("uses the quick amount, or the typed one for Custom", () => {
    expect(chosenCoinAmount(250, "")).toBe(250);
    expect(chosenCoinAmount("custom", "75")).toBe(75);
  });

  it("is null while nothing is chosen", () => {
    expect(chosenCoinAmount(null, "75")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";

import { chosenCoinAmount } from "./coinChoices";

describe("chosenCoinAmount", () => {
  it("uses the quick amount, or the typed one for Custom", () => {
    expect(chosenCoinAmount(250, "")).toBe(250);
    expect(chosenCoinAmount("custom", "75")).toBe(75);
  });

  it("is null while nothing is chosen", () => {
    expect(chosenCoinAmount(null, "75")).toBeNull();
  });

  it.each(["", "0", "-3", "1.5", "1e3", "9007199254740992"])(
    "rejects an invalid custom amount %j",
    (input) => {
      expect(chosenCoinAmount("custom", input)).toBeNull();
    },
  );
});

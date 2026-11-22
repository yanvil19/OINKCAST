import { describe, expect, it } from "vitest";

import type { Answer } from "../../api/predictions";
import { countEveryonePicked, pickerPercent } from "./answerTotals";

function answerPickedBy(pickerCount: number): Answer {
  return { id: 1, text: "Yes", order: 0, total_coins: pickerCount * 10, picker_count: pickerCount };
}

describe("countEveryonePicked", () => {
  it("adds up the players on every answer", () => {
    expect(countEveryonePicked([answerPickedBy(3), answerPickedBy(1), answerPickedBy(0)])).toBe(4);
  });
});

describe("pickerPercent", () => {
  it("gives the answer's share of the players who picked", () => {
    expect(pickerPercent(answerPickedBy(3), 4)).toBe(75);
    expect(pickerPercent(answerPickedBy(1), 4)).toBe(25);
  });

  it("rounds to a whole percent", () => {
    expect(pickerPercent(answerPickedBy(2), 3)).toBe(67);
    expect(pickerPercent(answerPickedBy(1), 3)).toBe(33);
  });

  it("is 0 before the first pick", () => {
    expect(pickerPercent(answerPickedBy(0), 0)).toBe(0);
  });
});

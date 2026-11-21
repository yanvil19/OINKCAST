import { describe, expect, it } from "vitest";

import type { Answer } from "../../api/predictions";
import { answerTotals, formatRewardRatio } from "./answerTotals";

function answerWith(totalCoins: number): Answer {
  return { id: 1, text: "Yes", order: 0, total_coins: totalCoins, picker_count: 1 };
}

describe("answerTotals", () => {
  it("gives the answer's share of the coin pool and the reward ratio", () => {
    const totals = answerTotals(answerWith(40), 100);

    expect(totals).toEqual({ percent: 40, rewardRatio: 2.5 });
  });

  it("has no ratio for an answer nobody picked yet", () => {
    expect(answerTotals(answerWith(0), 100)).toEqual({ percent: 0, rewardRatio: null });
  });

  it("is empty before the first pick", () => {
    expect(answerTotals(answerWith(0), 0)).toEqual({ percent: 0, rewardRatio: null });
  });
});

describe("formatRewardRatio", () => {
  it("shows one decimal, rounded down", () => {
    expect(formatRewardRatio(2.5)).toBe("1:2.5");
    expect(formatRewardRatio(3.33333)).toBe("1:3.3");
    expect(formatRewardRatio(1.99)).toBe("1:1.9");
    expect(formatRewardRatio(1)).toBe("1:1.0");
  });
});

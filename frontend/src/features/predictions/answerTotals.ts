import type { Answer } from "../../api/predictions";

const PERCENT = 100;

/** What an answer's bar shows: its share of the coin pool, and the reward ratio. */
export type AnswerTotals = {
  /** Whole percent of the coin pool on this answer, 0 when nobody picked yet. */
  percent: number;
  /**
   * How many coins come back for each coin picked here if this answer is correct, e.g. 2.5
   * (your coins back plus your share of the other answers). Null while nobody picked it.
   * Only information: it changes with every pick until the prediction locks.
   */
  rewardRatio: number | null;
};

export function answerTotals(answer: Answer, totalCoinPool: number): AnswerTotals {
  if (totalCoinPool === 0 || answer.total_coins === 0) {
    return { percent: 0, rewardRatio: null };
  }

  const percent = Math.round((answer.total_coins * PERCENT) / totalCoinPool);
  const rewardRatio = totalCoinPool / answer.total_coins;
  return { percent, rewardRatio };
}

/** "1:2.5": one coin picked, two and a half back. One decimal, rounded down so it never promises too much. */
export function formatRewardRatio(rewardRatio: number): string {
  const roundedDown = Math.floor(rewardRatio * 10) / 10;
  return `1:${roundedDown.toFixed(1)}`;
}

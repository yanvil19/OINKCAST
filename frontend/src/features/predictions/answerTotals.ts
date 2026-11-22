import type { Answer } from "../../api/predictions";

const PERCENT = 100;

/**
 * How many players picked an answer on this prediction. A player picks one answer per
 * prediction (adding coins keeps the same answer), so the answers' picker counts add up to it.
 */
export function countEveryonePicked(answers: Answer[]): number {
  let everyonePickedCount = 0;
  for (const answer of answers) {
    everyonePickedCount += answer.picker_count;
  }
  return everyonePickedCount;
}

/** Whole percent of the players who picked this answer, 0 before the first pick. */
export function pickerPercent(answer: Answer, everyonePickedCount: number): number {
  if (everyonePickedCount === 0) {
    return 0;
  }
  return Math.round((answer.picker_count * PERCENT) / everyonePickedCount);
}

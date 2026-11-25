import type { ReactNode } from "react";

import { answerColorClass } from "./answerColors";
import { CoinIcon } from "./CoinIcon";
import { joinClassNames } from "./joinClassNames";
import type { PixelDesign } from "./pixelDesign";

type Props = {
  text: string;
  /** The answer's place in the prediction (0 for the first), which picks its color. */
  colorIndex: number;
  /** How many players picked this answer. */
  pickerCount: number;
  /** Their share of everyone who picked on this prediction, as a whole percent. */
  percent: number;
  totalCoins: number;
  /** The room's coin, or null for the default coin. */
  coin: PixelDesign | null;
  /** Something after the answer text, like "Your pick" or "Correct answer". */
  marker?: ReactNode;
};

/**
 * One answer's live totals (STYLES.md section 7, `AnswerBar`): the text with its votes ("3 votes
 * [75%]": how many players picked it and their share of everyone who picked), a Line-bordered
 * Surface track filled with the answer's pastel to that share, then the coins on it. The text
 * sits outside the bar, so it reads well over any fill in both themes, and the color is never
 * the only way to tell answers apart.
 */
export function AnswerBar({ text, colorIndex, pickerCount, percent, totalCoins, coin, marker }: Props) {
  const colorClass = answerColorClass(colorIndex);

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-4">
        <p className="flex min-w-0 flex-wrap items-center gap-2 font-medium text-ink">
          <span className="break-words">{text}</span>
          {marker}
        </p>
        <p className="shrink-0 font-pixel text-lg text-ink">
          {describeVotes(pickerCount)} [{percent}%]
        </p>
      </div>

      <div className="h-3 overflow-hidden rounded-full border border-line bg-surface" aria-hidden="true">
        {/* Bars slide smoothly as picks come in (STYLES.md section 10), or jump with reduced motion. */}
        <div
          className={joinClassNames(
            "h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none",
            colorClass,
          )}
          style={{ width: `${percent}%` }}
        />
      </div>

      <p className="inline-flex items-center gap-1 mono-label text-ink-faint">
        <CoinIcon coin={coin} size="small" />
        {totalCoins.toLocaleString("en")} coins
      </p>
    </div>
  );
}

/** Players call each pick a vote here: "1 vote", "3 votes". */
function describeVotes(pickerCount: number): string {
  if (pickerCount === 1) {
    return "1 vote";
  }
  return `${pickerCount} votes`;
}

import type { ReactNode } from "react";

import type { CoinPixels } from "./coinArt";
import { CoinIcon } from "./CoinIcon";
import { joinClassNames } from "./joinClassNames";

// Answer colors in order (STYLES.md section 2, "Prediction answer colors"): answer 1 is Sky,
// answer 2 Bubblegum, and so on. Full class names, so Tailwind finds them.
const ANSWER_COLOR_CLASSES = [
  "bg-sky",
  "bg-bubblegum",
  "bg-mint",
  "bg-lemon",
  "bg-lavender",
  "bg-peach",
  "bg-seafoam",
  "bg-rose",
  "bg-latte",
  "bg-fog",
];

type Props = {
  text: string;
  /** The answer's place in the prediction (0 for the first), which picks its color. */
  colorIndex: number;
  percent: number;
  totalCoins: number;
  pickerCount: number;
  /** "1:2.5", or null while nobody picked this answer. */
  rewardRatioText: string | null;
  /** The room's coin, or null for the default coin. */
  coin: CoinPixels | null;
  /** Something after the answer text, like "Your pick" or "Correct answer". */
  marker?: ReactNode;
};

/**
 * One answer's live totals (STYLES.md section 7, `AnswerBar`): the text and percent, a
 * Line-bordered Surface track filled with the answer's pastel, then coins, people and the
 * reward ratio. The text sits outside the bar, so it reads well over any fill in both themes,
 * and the color is never the only way to tell answers apart.
 */
export function AnswerBar({
  text,
  colorIndex,
  percent,
  totalCoins,
  pickerCount,
  rewardRatioText,
  coin,
  marker,
}: Props) {
  const colorClass = ANSWER_COLOR_CLASSES[colorIndex % ANSWER_COLOR_CLASSES.length];

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-4">
        <p className="flex min-w-0 flex-wrap items-center gap-2 font-medium text-ink">
          <span className="break-words">{text}</span>
          {marker}
        </p>
        <p className="shrink-0 font-pixel text-lg text-ink">{percent}%</p>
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

      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 mono-label text-ink-faint">
        <span className="inline-flex items-center gap-1">
          <CoinIcon coin={coin} size="small" />
          {totalCoins.toLocaleString("en")} coins
        </span>
        <span>{describePeople(pickerCount)}</span>
        {rewardRatioText !== null && <span>Ratio {rewardRatioText}</span>}
      </p>
    </div>
  );
}

function describePeople(pickerCount: number): string {
  if (pickerCount === 1) {
    return "1 person";
  }
  return `${pickerCount} people`;
}

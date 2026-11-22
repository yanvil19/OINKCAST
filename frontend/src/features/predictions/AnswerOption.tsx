import type { ReactNode } from "react";

import { joinClassNames } from "../../components/joinClassNames";
import { PixelRadio } from "../../components/PixelRadio";

const OPTION_CLASSES =
  "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink";
// The chosen answer gets an Ink border and ring (two pixels thick) on Surface, so it stands out
// in both themes without relying on the answer's pastel color.
const CHOSEN_CLASSES = "border-ink bg-surface ring-1 ring-ink";
const NOT_CHOSEN_CLASSES = "border-line hover:border-line-strong hover:bg-surface";
// After the first pick the answer can't change, so the other answers can't be chosen.
const LOCKED_OUT_CLASSES = "cursor-default border-line";

type Props = {
  /** The radio group's name, the same for every answer of one prediction. */
  groupName: string;
  answerId: number;
  /** What screen readers call this choice: the answer's text. */
  answerText: string;
  isChosen: boolean;
  /** True for the other answers once I picked one: picks always stay on the same answer. */
  isDisabled: boolean;
  onChoose: () => void;
  /** The answer's totals (an `AnswerBar`), shown next to the radio. */
  children: ReactNode;
};

/**
 * One answer of an open prediction, to tap and choose for a pick (FRONTEND.md section 9). The
 * whole row is the choice: a pixel radio, then the answer's live totals. A real radio button
 * underneath, so arrow keys move between the answers.
 */
export function AnswerOption({
  groupName,
  answerId,
  answerText,
  isChosen,
  isDisabled,
  onChoose,
  children,
}: Props) {
  let stateClasses = NOT_CHOSEN_CLASSES;
  if (isChosen) {
    stateClasses = CHOSEN_CLASSES;
  } else if (isDisabled) {
    stateClasses = LOCKED_OUT_CLASSES;
  }

  return (
    <label className={joinClassNames(OPTION_CLASSES, stateClasses)}>
      <input
        type="radio"
        name={groupName}
        value={answerId}
        aria-label={answerText}
        checked={isChosen}
        disabled={isDisabled}
        onChange={onChoose}
        className="sr-only"
      />
      <PixelRadio
        isChosen={isChosen}
        className={isDisabled ? "mt-1 shrink-0 text-line-strong" : "mt-1 shrink-0 text-ink"}
      />
      <div className="min-w-0 flex-1">{children}</div>
    </label>
  );
}

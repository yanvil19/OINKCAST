import type { Answer } from "../../api/predictions";
import { answerColorClass } from "../../components/answerColors";
import { CHOICE_CHIP_CLASSES } from "../../components/choiceChip";

type Props = {
  /** The radio group's name, the same for every answer of one prediction. */
  groupName: string;
  answer: Answer;
  /** The answer's place in the prediction (0 for the first), which picks its color dot. */
  answerIndex: number;
  isChosen: boolean;
  onChoose: () => void;
};

/**
 * One answer as a round chip with its color dot, to choose it: for a pick, or for the correct
 * answer. A radio button underneath, so arrow keys move between the answers.
 */
export function AnswerChoice({ groupName, answer, answerIndex, isChosen, onChoose }: Props) {
  return (
    <label className={CHOICE_CHIP_CLASSES}>
      <input
        type="radio"
        name={groupName}
        value={answer.id}
        checked={isChosen}
        onChange={onChoose}
        className="sr-only"
        required
      />
      <span className={`size-3 shrink-0 rounded-full border border-line ${answerColorClass(answerIndex)}`} />
      <span className="font-medium break-words">{answer.text}</span>
    </label>
  );
}

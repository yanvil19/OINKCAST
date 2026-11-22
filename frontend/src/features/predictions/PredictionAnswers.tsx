import type { Answer, Prediction } from "../../api/predictions";
import { AnswerBar } from "../../components/AnswerBar";
import { Badge } from "../../components/Badge";
import type { CoinPixels } from "../../components/coinArt";
import { CheckIcon } from "../../components/Icons";
import { AnswerOption } from "./AnswerOption";
import { answerTotals, formatRewardRatio } from "./answerTotals";

/** Choosing an answer for a pick: which one is chosen, and how to choose another. */
export type AnswerChoosing = {
  chosenAnswerId: number | null;
  onChoose: (answerId: number) => void;
};

type Props = {
  prediction: Prediction;
  /** The room's coin, or null for the default coin. */
  coin: CoinPixels | null;
  /** Set while I can pick: then each answer is a choice. Null shows only the totals. */
  choosing: AnswerChoosing | null;
};

/**
 * A prediction's answers with their live totals (FRONTEND.md section 9). While I can pick, each
 * answer is a radio choice to tap; otherwise it's a plain list.
 */
export function PredictionAnswers({ prediction, coin, choosing }: Props) {
  if (choosing === null) {
    return (
      <ul aria-label="Answers" className="space-y-4">
        {prediction.answers.map((answer, answerIndex) => (
          <li key={answer.id}>
            <AnswerTotals prediction={prediction} answer={answer} answerIndex={answerIndex} coin={coin} />
          </li>
        ))}
      </ul>
    );
  }

  const myPick = prediction.my_pick;
  return (
    <div role="radiogroup" aria-label="Your answer" className="space-y-3">
      {prediction.answers.map((answer, answerIndex) => {
        // After the first pick, coins can only be added to the same answer.
        const isOtherThanMyPick = myPick !== null && myPick.answer_id !== answer.id;
        return (
          <AnswerOption
            key={answer.id}
            groupName={`answer-${prediction.id}`}
            answerId={answer.id}
            answerText={answer.text}
            isChosen={choosing.chosenAnswerId === answer.id}
            isDisabled={isOtherThanMyPick}
            onChoose={() => choosing.onChoose(answer.id)}
          >
            <AnswerTotals prediction={prediction} answer={answer} answerIndex={answerIndex} coin={coin} />
          </AnswerOption>
        );
      })}
    </div>
  );
}

type TotalsProps = {
  prediction: Prediction;
  answer: Answer;
  answerIndex: number;
  coin: CoinPixels | null;
};

function AnswerTotals({ prediction, answer, answerIndex, coin }: TotalsProps) {
  const totals = answerTotals(answer, prediction.total_coin_pool);
  // The ratio only helps while picks can still change. After that, the result says it all.
  let rewardRatioText = null;
  if (prediction.status === "open" && totals.rewardRatio !== null) {
    rewardRatioText = formatRewardRatio(totals.rewardRatio);
  }

  return (
    <AnswerBar
      text={answer.text}
      colorIndex={answerIndex}
      percent={totals.percent}
      totalCoins={answer.total_coins}
      pickerCount={answer.picker_count}
      rewardRatioText={rewardRatioText}
      coin={coin}
      marker={
        <AnswerMarkers
          isMyPick={prediction.my_pick?.answer_id === answer.id}
          isCorrect={prediction.correct_answer_id === answer.id}
        />
      }
    />
  );
}

type MarkerProps = {
  isMyPick: boolean;
  isCorrect: boolean;
};

/** "Correct answer" (Mint, with a check) and "Your pick" next to an answer's text. */
function AnswerMarkers({ isMyPick, isCorrect }: MarkerProps) {
  return (
    <>
      {isCorrect && (
        <span className="inline-flex items-center gap-1 rounded-full bg-mint px-3 py-1 mono-label text-on-pastel">
          <CheckIcon />
          Correct answer
        </span>
      )}
      {isMyPick && <Badge look="outline">Your pick</Badge>}
    </>
  );
}

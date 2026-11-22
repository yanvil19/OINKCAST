import { useId } from "react";

import type { Prediction } from "../../api/predictions";
import { AnswerBar } from "../../components/AnswerBar";
import { Badge } from "../../components/Badge";
import type { CoinPixels } from "../../components/coinArt";
import { CoinIcon } from "../../components/CoinIcon";
import { CheckIcon } from "../../components/Icons";
import { answerTotals, formatRewardRatio } from "./answerTotals";
import { OngoingDots } from "./OngoingDots";
import { PickForm } from "./PickForm";
import { PredictionOutcome } from "./PredictionOutcome";
import { isPredictionLocked } from "./predictionLock";
import { PredictionModTools } from "./PredictionModTools";
import { PredictionTimeLabel } from "./PredictionTimeLabel";

type Props = {
  prediction: Prediction;
  /** The room's coin, or null for the default coin. */
  coin: CoinPixels | null;
  /** The server's clock right now, in milliseconds (useServerNow). */
  serverNow: number;
  /** Members can pick. Visitors of a public room and admins only look. */
  canPick: boolean;
  /** The room's owner and mods can lock, resolve and cancel. */
  canManage: boolean;
};

/**
 * One prediction (FRONTEND.md section 9): when it locks, the question and result rules, the
 * live totals of each answer, and how it ended.
 */
export function PredictionCard({ prediction, coin, serverNow, canPick, canManage }: Props) {
  const questionId = useId();
  const isLocked = isPredictionLocked(prediction, serverNow);

  return (
    <article
      aria-labelledby={questionId}
      className="space-y-5 rounded-xl border border-line bg-page p-4 shadow-card sm:p-6"
    >
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <PredictionTimeLabel prediction={prediction} serverNow={serverNow} isLocked={isLocked} />
          {/* "Open" covers both picks still open and locked while waiting for the result. */}
          {prediction.status === "open" && <OngoingDots />}
        </div>
        <h3 id={questionId} className="text-xl break-words">
          {prediction.question}
        </h3>
        {prediction.rules !== "" && (
          <p className="text-sm break-words text-ink-soft">
            <span className="font-medium text-ink">Result rules:</span> {prediction.rules}
          </p>
        )}
      </div>

      <ul aria-label="Answers" className="space-y-4">
        {prediction.answers.map((answer, answerIndex) => {
          const totals = answerTotals(answer, prediction.total_coin_pool);
          // The ratio only helps while picks can still change. After that, the result says it all.
          let rewardRatioText = null;
          if (prediction.status === "open" && totals.rewardRatio !== null) {
            rewardRatioText = formatRewardRatio(totals.rewardRatio);
          }

          return (
            <li key={answer.id}>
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
            </li>
          );
        })}
      </ul>

      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 mono-label text-ink-faint">
        <span className="inline-flex items-center gap-1">
          Coin pool
          <CoinIcon coin={coin} size="small" />
          {prediction.total_coin_pool.toLocaleString("en")}
        </span>
        <span>By {prediction.created_by.username}</span>
      </p>

      {canPick && prediction.status === "open" && !isLocked && <PickForm prediction={prediction} />}

      <PredictionOutcome prediction={prediction} isLocked={isLocked} />

      {canManage && prediction.status === "open" && (
        <PredictionModTools prediction={prediction} isLocked={isLocked} />
      )}
    </article>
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

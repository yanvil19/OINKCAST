import { useId, useState } from "react";

import { PIG_FART_KEY } from "../../api/minigames";
import type { Prediction } from "../../api/predictions";
import { CoinIcon } from "../../components/CoinIcon";
import type { PixelDesign } from "../../components/pixelDesign";
import { useMe } from "../../hooks/useMe";
import { MinigameLineup } from "../minigames/MinigameLineup";
import { PigFartPanel } from "../minigames/pigFart/PigFartPanel";
import { useAskToPlayAfterLock } from "../minigames/useAskToPlayAfterLock";
import { OngoingDots } from "./OngoingDots";
import { PickForm } from "./PickForm";
import { PickTimeBar } from "./PickTimeBar";
import { mostCoinsToAdd } from "./pickLimits";
import { PredictionAnswers, type AnswerChoosing } from "./PredictionAnswers";
import { PredictionOutcome } from "./PredictionOutcome";
import { isPredictionLocked } from "./predictionLock";
import { PredictionModTools } from "./PredictionModTools";
import { PredictionTimeLabel } from "./PredictionTimeLabel";

type Props = {
  prediction: Prediction;
  /** The room's coin, or null for the default coin. */
  coin: PixelDesign | null;
  /** The server's clock right now, in milliseconds (useServerNow). */
  serverNow: number;
  /** Members can pick. Visitors of a public room and admins only look. */
  canPick: boolean;
  /** The room's owner and mods can lock, resolve and cancel. */
  canManage: boolean;
  onDismissPigFart?: () => void;
};

/**
 * One prediction (FRONTEND.md section 9): when it locks, the question and result rules, the
 * live totals of each answer (tap one to pick it), and how it ended. A minigame round also
 * shows its entrants (MINIGAMES.md).
 */
export function PredictionCard({ prediction, coin, serverNow, canPick, canManage, onDismissPigFart }: Props) {
  const questionId = useId();
  const me = useMe();
  const [chosenAnswerId, setChosenAnswerId] = useState<number | null>(null);
  const isLocked = isPredictionLocked(prediction, serverNow);
  const isPigFart = prediction.minigame?.game === PIG_FART_KEY;
  useAskToPlayAfterLock(prediction, isLocked);

  const isPickOpen = canPick && prediction.status === "open" && !isLocked;
  // After the first pick, the answer stays the same: coins can only be added to it.
  const answerIdForPick = prediction.my_pick?.answer_id ?? chosenAnswerId;
  // Answers are only choices while coins can still go in (not with an empty piggy bank).
  let canChooseAnswer = false;
  if (isPickOpen && me.data) {
    canChooseAnswer = mostCoinsToAdd(me.data, prediction) > 0;
  }
  let choosing: AnswerChoosing | null = null;
  if (canChooseAnswer) {
    choosing = { chosenAnswerId: answerIdForPick, onChoose: setChosenAnswerId };
  }

  return (
    <article aria-labelledby={questionId} className="space-y-5 card-surface p-4 shadow-card sm:p-6">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <PredictionTimeLabel prediction={prediction} serverNow={serverNow} isLocked={isLocked} />
          {/* "Open" covers both picks still open and locked while waiting for the result. */}
          {prediction.status === "open" && <OngoingDots />}
        </div>
        {prediction.status === "open" && !isLocked && (
          <PickTimeBar prediction={prediction} serverNow={serverNow} />
        )}
        <h3 id={questionId} className="text-xl break-words">
          {prediction.question}
        </h3>
        {prediction.rules !== "" && (
          <p className="text-sm break-words text-ink-soft">
            <span className="font-medium text-ink">Result rules:</span> {prediction.rules}
          </p>
        )}
      </div>

      {!isPigFart && <MinigameLineup prediction={prediction} />}

      {isPigFart ? (
        <PigFartPanel
          prediction={prediction}
          coin={coin}
          isLocked={isLocked}
          canJoin={isPickOpen}
          onDismiss={onDismissPigFart}
        />
      ) : (
        <PredictionAnswers prediction={prediction} coin={coin} choosing={choosing} />
      )}

      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 mono-label text-ink-faint">
        <span className="inline-flex items-center gap-1">
          Coin pool
          <CoinIcon coin={coin} size="small" />
          {prediction.total_coin_pool.toLocaleString("en")}
        </span>
        <span>By {prediction.created_by.username}</span>
      </p>

      {isPickOpen && !isPigFart && (
        <PickForm prediction={prediction} chosenAnswerId={answerIdForPick} coin={coin} />
      )}

      <PredictionOutcome prediction={prediction} isLocked={isLocked} />

      {canManage && prediction.status === "open" && !onDismissPigFart && (
        <PredictionModTools prediction={prediction} isLocked={isLocked} />
      )}
    </article>
  );
}

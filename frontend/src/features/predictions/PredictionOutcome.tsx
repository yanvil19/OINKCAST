import type { CancelReason, Prediction } from "../../api/predictions";
import { formatDateTime } from "../../components/formatDate";
import { Notice } from "../../components/Notice";
import { findMinigameView } from "../minigames/minigameViews";

// Why a prediction was cancelled (FRONTEND.md section 9, "Forgotten predictions").
const CANCEL_REASON_MESSAGES: Record<CancelReason, string> = {
  mod: "Cancelled by the room. Everyone got their coins back.",
  admin: "Cancelled by Oinkcast. Everyone got their coins back.",
  overdue: "Nobody gave the result in time, so everyone got their coins back.",
  room_deleted: "The room was closed, so everyone got their coins back.",
  not_enough_players: "Fewer than two players joined, so everyone got their coins back.",
};

type Props = {
  prediction: Prediction;
  /** Open but past its lock time, by the server's clock (isPredictionLocked). */
  isLocked: boolean;
};

type PredictionProps = {
  prediction: Prediction;
};

/**
 * How a prediction ended, or when a locked one is refunded if nobody gives the result. Then
 * what happened to my pick: "You called it!" (Mint), "Not this time." (Rose) or my coins back.
 */
export function PredictionOutcome({ prediction, isLocked }: Props) {
  if (prediction.status === "open") {
    if (!isLocked) {
      return null;
    }
    if (prediction.minigame !== null) {
      return <MinigamePlayingMessage game={prediction.minigame.game} />;
    }
    if (prediction.overdue_refund_at === null) {
      return null;
    }
    return (
      <p className="text-sm text-ink-soft">
        Refunded automatically if there's no result by {formatDateTime(prediction.overdue_refund_at)}.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {prediction.was_refunded && (
        <Notice tone="info" shouldAnnounce={false}>
          {describeRefund(prediction)}
        </Notice>
      )}
      <MyPickResult prediction={prediction} />
    </div>
  );
}

type PlayingMessageProps = {
  game: string;
};

/** Picks are closed and the server plays the minigame in a moment (useAskToPlayAfterLock). */
function MinigamePlayingMessage({ game }: PlayingMessageProps) {
  const view = findMinigameView(game);
  const message = view?.playingMessage ?? "Picks are closed. The minigame starts in a moment.";
  return <p className="text-sm text-ink-soft">{message}</p>;
}

function describeRefund(prediction: Prediction): string {
  if (prediction.status === "cancelled") {
    if (prediction.cancel_reason === null) {
      return "Cancelled. Everyone got their coins back.";
    }
    return CANCEL_REASON_MESSAGES[prediction.cancel_reason];
  }

  // Resolved, but nobody can get a reward: nobody picked the correct answer, or everyone
  // picked the same one (BACKEND.md section 5).
  const correctAnswer = prediction.answers.find((answer) => answer.id === prediction.correct_answer_id);
  if (correctAnswer === undefined || correctAnswer.total_coins === 0) {
    return "Nobody picked this one. Everyone got their coins back.";
  }
  return "Everyone picked the same answer, so everyone got their coins back.";
}

function MyPickResult({ prediction }: PredictionProps) {
  const myPick = prediction.my_pick;
  if (myPick === null) {
    return null;
  }

  if (prediction.was_refunded) {
    return (
      <p className="text-sm text-ink-soft">Your {myPick.amount.toLocaleString("en")} coins came back.</p>
    );
  }

  const isMyPickCorrect = myPick.answer_id === prediction.correct_answer_id;
  if (isMyPickCorrect) {
    const reward = myPick.reward ?? 0;
    return (
      <Notice tone="success" shouldAnnounce={false}>
        You called it! {reward.toLocaleString("en")} coins went to your piggy bank.
      </Notice>
    );
  }
  return (
    <Notice tone="error" shouldAnnounce={false}>
      Not this time. Your {myPick.amount.toLocaleString("en")} coins went to the others.
    </Notice>
  );
}

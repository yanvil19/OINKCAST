import { useState, type ReactNode } from "react";

import { describeApiError } from "../../api/client";
import type { Prediction } from "../../api/predictions";
import { Button } from "../../components/Button";
import { Loader } from "../../components/Loader";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { useMinigameReplay } from "./minigameQueries";
import { findMinigameView } from "./minigameViews";

// The title while the replay loads, before the dialog knows which minigame it is.
const LOADING_TITLE = "Minigame";

type Props = {
  predictionId: number;
  /** With the finished prediction once it loaded, so the room can show my result next. */
  onClose: (finishedPrediction: Prediction | null) => void;
};

/**
 * A played minigame round, played back in a dialog (MINIGAMES.md section 2, "Watching"). It
 * opens by itself for everyone in the room when a round is played, and from "Watch the race"
 * on the card later.
 */
export function MinigameReplayDialog({ predictionId, onClose }: Props) {
  const replay = useMinigameReplay(predictionId);
  const [isFinished, setIsFinished] = useState(false);
  const finishedPrediction = replay.data?.prediction ?? null;
  const round = finishedPrediction?.minigame ?? null;
  const view = replay.data ? findMinigameView(replay.data.game) : null;
  const close = () => onClose(finishedPrediction);

  let content: ReactNode = <Loader message="Getting ready..." />;
  if (replay.error) {
    content = <Notice tone="error">{describeApiError(replay.error)}</Notice>;
  } else if (replay.data) {
    const canShowReplay = view !== null && round !== null && finishedPrediction !== null;
    content = canShowReplay ? (
      <view.Replay
        prediction={finishedPrediction}
        round={round}
        outcome={replay.data.outcome}
        onFinished={() => setIsFinished(true)}
      />
    ) : (
      <Notice tone="info">This minigame can't be shown here, but its result is on the prediction.</Notice>
    );
  }

  return (
    <Modal title={view?.replayTitle ?? LOADING_TITLE} onClose={close} width="wide">
      {content}
      <Button variant={isFinished ? "primary" : "secondary"} className="w-full" onClick={close}>
        Close
      </Button>
    </Modal>
  );
}

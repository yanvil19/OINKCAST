import { useState } from "react";

import type { Prediction } from "../../api/predictions";
import { Button } from "../../components/Button";
import { FlagIcon } from "../../components/Icons";
import { MinigameReplayDialog } from "./MinigameReplayDialog";
import { findMinigameView } from "./minigameViews";

type Props = {
  prediction: Prediction;
};

/**
 * A minigame prediction's entrants on its card (the pigs), and once it's played, a button to
 * watch what happened. Nothing for a question, or a game this app doesn't know.
 */
export function MinigameLineup({ prediction }: Props) {
  const [isWatching, setIsWatching] = useState(false);
  const round = prediction.minigame;
  if (round === null) {
    return null;
  }
  const view = findMinigameView(round.game);
  if (view === null) {
    return null;
  }

  return (
    <div className="space-y-3">
      <view.Lineup prediction={prediction} round={round} />
      {round.is_played && (
        <Button variant="secondary" onClick={() => setIsWatching(true)}>
          <FlagIcon />
          {view.watchLabel}
        </Button>
      )}
      {isWatching && (
        <MinigameReplayDialog predictionId={prediction.id} onClose={() => setIsWatching(false)} />
      )}
    </div>
  );
}

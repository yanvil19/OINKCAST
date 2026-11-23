import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import type { Prediction } from "../../api/predictions";
import { predictionListQueryKey } from "../predictions/predictionQueries";

// V1 has no background jobs: the server plays a round the next time someone loads the room's
// predictions after picks close (BACKEND.md section 5, "Minigames"). Ask a moment after the
// lock, then now and then until the result comes in.
const FIRST_ASK_DELAY_MILLISECONDS = 1_500;
const NEXT_ASK_DELAY_MILLISECONDS = 5_000;

/**
 * While a minigame prediction is locked but not played yet, load the active predictions again
 * so the server plays it. The result then reaches everyone in the room as a live update.
 */
export function useAskToPlayAfterLock(prediction: Prediction, isLocked: boolean): void {
  const queryClient = useQueryClient();
  const isWaitingToBePlayed = prediction.kind === "minigame" && prediction.status === "open" && isLocked;
  const roomId = prediction.room_id;

  useEffect(() => {
    if (!isWaitingToBePlayed) {
      return;
    }
    function askToPlay() {
      void queryClient.invalidateQueries({ queryKey: predictionListQueryKey(roomId, "active") });
    }

    let intervalId: number | undefined;
    const timeoutId = window.setTimeout(() => {
      askToPlay();
      intervalId = window.setInterval(askToPlay, NEXT_ASK_DELAY_MILLISECONDS);
    }, FIRST_ASK_DELAY_MILLISECONDS);

    return () => {
      window.clearTimeout(timeoutId);
      window.clearInterval(intervalId);
    };
  }, [isWaitingToBePlayed, roomId, queryClient]);
}

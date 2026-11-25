import { useEffect, useEffectEvent } from "react";

import { Button } from "../../components/Button";
import type { ReplayClock } from "./useReplayClock";

type Props = {
  clock: ReplayClock;
  /** What happened, shown at the end: "Lady Pudding crossed the finish line first!" */
  resultMessage: string;
  /** Called once when the replay reaches its end. */
  onFinished: () => void;
};

/** Under every minigame's replay: the result once it's over, and skipping or watching again. */
export function MinigameReplayControls({ clock, resultMessage, onFinished }: Props) {
  const finish = useEffectEvent(onFinished);
  useEffect(() => {
    if (clock.isFinished) {
      finish();
    }
  }, [clock.isFinished]);

  return (
    <>
      {/* Said out loud once the replay is over, and shown for everyone. */}
      <p role="status" className="min-h-6 font-medium">
        {clock.isFinished && resultMessage}
      </p>

      <div className="flex flex-col gap-3 sm:flex-row">
        {!clock.isFinished && (
          <Button variant="secondary" onClick={clock.skipToEnd}>
            Skip to the end
          </Button>
        )}
        {clock.isFinished && !clock.isMotionReduced && (
          <Button variant="secondary" onClick={clock.playAgain}>
            Watch again
          </Button>
        )}
      </div>
    </>
  );
}

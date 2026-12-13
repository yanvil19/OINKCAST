import type { Prediction } from "../../api/predictions";
import { shareOfPickTimeLeft } from "./predictionLock";

type Props = {
  prediction: Prediction;
  /** The server's clock right now, in milliseconds (useServerNow). */
  serverNow: number;
};

/**
 * A long Ink bar under "Starts in" that empties as the time for picks runs out (FRONTEND.md
 * section 9). Monochrome and square, like the pixel art. Decorative: the countdown text says the
 * same thing. It shrinks smoothly between the one-second ticks, or jumps once a second with
 * reduced motion.
 */
export function PickTimeBar({ prediction, serverNow }: Props) {
  const percentLeft = shareOfPickTimeLeft(prediction, serverNow) * 100;

  return (
    <div aria-hidden="true" className="h-2 w-full overflow-hidden border border-line bg-surface">
      <div
        data-testid="pick-time-bar"
        className="h-full bg-ink transition-[width] duration-1000 ease-linear motion-reduce:transition-none"
        style={{ width: `${percentLeft}%` }}
      />
    </div>
  );
}

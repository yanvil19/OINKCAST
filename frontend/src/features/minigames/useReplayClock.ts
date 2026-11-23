import { useEffect, useState } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function prefersReducedMotion(): boolean {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/** One run of the clock: where it starts. Each new run gets a new object, so it starts over. */
type ClockRun = {
  startAtMilliseconds: number;
};

export type ReplayClock = {
  /** How far into the replay, from 0 to the replay's length. */
  elapsedMilliseconds: number;
  isFinished: boolean;
  /** True when the player turned off animations: the replay starts at its end. */
  isMotionReduced: boolean;
  playAgain: () => void;
  skipToEnd: () => void;
};

/**
 * A clock for playing back a replay (STYLES.md section 10): it runs from 0 to
 * `lengthMilliseconds` on animation frames. With reduced motion it starts at the end, so only
 * the result shows.
 */
export function useReplayClock(lengthMilliseconds: number): ReplayClock {
  const [isMotionReduced] = useState(prefersReducedMotion);
  const [run, setRun] = useState<ClockRun>(() => ({
    startAtMilliseconds: isMotionReduced ? lengthMilliseconds : 0,
  }));
  const [elapsedMilliseconds, setElapsedMilliseconds] = useState(run.startAtMilliseconds);

  useEffect(() => {
    if (run.startAtMilliseconds >= lengthMilliseconds) {
      return;
    }
    let firstFrameTime: number | null = null;
    let frameId = requestAnimationFrame(showFrame);

    function showFrame(frameTime: number) {
      if (firstFrameTime === null) {
        firstFrameTime = frameTime;
      }
      const elapsed = Math.min(run.startAtMilliseconds + frameTime - firstFrameTime, lengthMilliseconds);
      setElapsedMilliseconds(elapsed);
      if (elapsed < lengthMilliseconds) {
        frameId = requestAnimationFrame(showFrame);
      }
    }

    return () => cancelAnimationFrame(frameId);
  }, [run, lengthMilliseconds]);

  function playAgain() {
    setElapsedMilliseconds(0);
    setRun({ startAtMilliseconds: 0 });
  }

  function skipToEnd() {
    setElapsedMilliseconds(lengthMilliseconds);
    setRun({ startAtMilliseconds: lengthMilliseconds });
  }

  return {
    elapsedMilliseconds,
    isFinished: elapsedMilliseconds >= lengthMilliseconds,
    isMotionReduced,
    playAgain,
    skipToEnd,
  };
}

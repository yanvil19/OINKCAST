import { useEffect, useRef, useState } from "react";

// Long enough to see the coins add up, short enough to settle well before the next update.
const EASE_MILLISECONDS = 1200;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Fast at first, then gently slowing down to the new number. */
function easeOut(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/**
 * A number that glides to each new value instead of jumping (STYLES.md section 10). The first
 * value shows at once, and with reduced motion every new value does too.
 */
export function useEasedNumber(target: number): number {
  const [shownNumber, setShownNumber] = useState(target);
  // The number on screen right now, so a new target glides on from wherever it got to.
  const shownNumberRef = useRef(target);

  useEffect(() => {
    const startNumber = shownNumberRef.current;
    if (startNumber === target) {
      return;
    }

    let duration = EASE_MILLISECONDS;
    if (prefersReducedMotion()) {
      duration = 0;
    }

    const startTime = performance.now();
    let frameId = 0;

    function showFrame(now: number) {
      let progress = 1;
      if (duration > 0) {
        // A frame's time can be a moment before the glide started: never go below the start.
        const elapsed = Math.max(now - startTime, 0);
        progress = Math.min(elapsed / duration, 1);
      }
      const frameNumber = Math.round(startNumber + (target - startNumber) * easeOut(progress));
      shownNumberRef.current = frameNumber;
      setShownNumber(frameNumber);

      if (progress < 1) {
        frameId = requestAnimationFrame(showFrame);
      }
    }

    frameId = requestAnimationFrame(showFrame);
    return () => cancelAnimationFrame(frameId);
  }, [target]);

  return shownNumber;
}

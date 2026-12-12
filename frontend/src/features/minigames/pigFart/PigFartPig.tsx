import { useEffect, useRef, useState } from "react";

import { PixelArt } from "../../../components/PixelArt";
import { drawSittingPig, SITTING_PIG_COLORS } from "./sittingPig";

const CALM_PIG = drawSittingPig(false);
const STARTLED_PIG = drawSittingPig(true);
const FART_REACTION_MILLISECONDS = 850;
const TAP_ANIMATION_MILLISECONDS = 100;

type Props = {
  tapCount: number;
  fartCount: number;
  canTap: boolean;
  onTap: () => void;
  showLastFart?: boolean;
};

/** A tappable pig that reacts to confirmed taps from anyone in the room. */
export function PigFartPig({ tapCount, fartCount, canTap, onTap, showLastFart = false }: Props) {
  const pig = useRef<HTMLSpanElement>(null);
  const previousTap = useRef(tapCount);
  const previousFart = useRef(fartCount);
  const tapAnimation = useRef<Animation | undefined>(undefined);
  const [startledBy, setStartledBy] = useState(showLastFart ? fartCount : 0);

  useEffect(() => {
    if (showLastFart) {
      const timer = window.setTimeout(() => setStartledBy(0), FART_REACTION_MILLISECONDS);
      return () => window.clearTimeout(timer);
    }
  }, [showLastFart]);

  function animateTap() {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    tapAnimation.current?.cancel();
    tapAnimation.current = pig.current?.animate?.(
      [{ scale: "1" }, { scale: "1.08", offset: 0.45 }, { scale: "1" }],
      TAP_ANIMATION_MILLISECONDS,
    );
  }

  useEffect(() => {
    if (previousTap.current === tapCount) {
      return;
    }
    previousTap.current = tapCount;
    animateTap();
  }, [tapCount]);

  useEffect(() => {
    if (previousFart.current !== fartCount) {
      previousFart.current = fartCount;
      const frame = requestAnimationFrame(() => setStartledBy(fartCount));
      const timer = window.setTimeout(() => setStartledBy(0), FART_REACTION_MILLISECONDS);
      return () => {
        cancelAnimationFrame(frame);
        window.clearTimeout(timer);
      };
    }
  }, [fartCount]);

  return (
    <button
      type="button"
      aria-label="Tap the pig"
      disabled={!canTap}
      onClick={() => {
        animateTap();
        previousTap.current = tapCount + 1;
        onTap();
      }}
      className="relative isolate grid size-44 touch-manipulation place-items-center rounded-xl enabled:cursor-pointer [&::after]:hidden"
    >
      {startledBy > 0 && (
        <span key={startledBy} aria-hidden="true" className="absolute right-0 bottom-12 flex items-end">
          <span className="size-9 rounded-full bg-mint motion-safe:animate-pulse" />
          <span className="-ml-1 size-5 rounded-full bg-fog motion-safe:animate-pulse" />
        </span>
      )}
      <span ref={pig} className="relative block">
        <PixelArt pixels={startledBy > 0 ? STARTLED_PIG : CALM_PIG} colors={SITTING_PIG_COLORS} scale={6} />
      </span>
    </button>
  );
}

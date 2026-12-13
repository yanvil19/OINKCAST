import { useEffect, useEffectEvent, useRef, useState } from "react";

import { PixelArt } from "../../../components/PixelArt";
import { FoodSprite } from "./pigFartFood";
import { drawSittingPig, SITTING_PIG_COLORS } from "./sittingPig";

const CALM_PIG = drawSittingPig(false);
const HUNGRY_PIG = drawSittingPig(false, true);
const STARTLED_PIG = drawSittingPig(true);
const FART_CLOUD = [
  "......ooo...",
  "...ooommmoo.",
  "..ommfmmmmo.",
  "ooommmmmfooo",
  ".ommmmfffmmo",
  "..ooommmmmoo",
  ".....ooooo..",
] as const;
const FART_COLORS = { o: "fill-coin-ink", m: "fill-mint", f: "fill-fog" };
export const EAT_MILLISECONDS = 360;
const FART_REACTION_MILLISECONDS = 850;

type Props = {
  feedCount: number;
  feedStartedAt?: number;
  fartCount: number;
  isFoodNear?: boolean;
};

export function PigFartPig({ feedCount, feedStartedAt, fartCount, isFoodNear }: Props) {
  const previousFeed = useRef(feedCount);
  const previousFart = useRef(fartCount);
  const [eatingFeed, setEatingFeed] = useState<number | null>(null);
  const [reactingToFart, setReactingToFart] = useState<number | null>(null);

  useEffect(() => {
    const justAte = feedCount > previousFeed.current;
    previousFeed.current = feedCount;
    if (!justAte) {
      return;
    }
    const frame = requestAnimationFrame(() => setEatingFeed(feedCount));
    const settle = window.setTimeout(() => setEatingFeed(null), EAT_MILLISECONDS);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
    };
  }, [feedCount]);

  const getFartDelay = useEffectEvent(() =>
    feedStartedAt === undefined
      ? EAT_MILLISECONDS
      : Math.max(0, feedStartedAt + EAT_MILLISECONDS - Date.now()),
  );

  useEffect(() => {
    if (previousFart.current === fartCount) {
      return;
    }
    const delay = getFartDelay();
    const fart = window.setTimeout(() => {
      previousFart.current = fartCount;
      setReactingToFart(fartCount);
    }, delay);
    const settle = window.setTimeout(() => setReactingToFart(null), delay + FART_REACTION_MILLISECONDS);
    return () => {
      window.clearTimeout(fart);
      window.clearTimeout(settle);
    };
  }, [fartCount]);

  const reaction = eatingFeed === feedCount ? "eat" : reactingToFart === fartCount ? "fart" : null;
  const pixels =
    reaction === "eat" || isFoodNear ? HUNGRY_PIG : reaction === "fart" ? STARTLED_PIG : CALM_PIG;
  return (
    <div data-reaction={reaction ?? undefined} className="relative isolate grid size-44 place-items-center">
      {reaction === "fart" && (
        <PixelArt
          pixels={FART_CLOUD}
          colors={FART_COLORS}
          scale={6}
          className="pointer-events-none absolute -right-5 bottom-10 motion-safe:animate-pig-fart-cloud"
        />
      )}
      <PixelArt pixels={pixels} colors={SITTING_PIG_COLORS} scale={6} />
      {reaction === "eat" && (
        <span
          key={feedCount}
          aria-hidden="true"
          className="pointer-events-none absolute top-[56%] left-1/2 -translate-x-1/2 motion-safe:animate-pig-fart-swallow"
        >
          <FoodSprite feedCount={Math.max(0, feedCount - 1)} scale={3} />
        </span>
      )}
    </div>
  );
}

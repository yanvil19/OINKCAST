import { useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";

import { PixelArt } from "../../../components/PixelArt";
import { FoodSprite } from "./FoodSprite";
import { pigFartFood } from "./pigFartFood";
import { PigFartPig } from "./PigFartPig";

type Props = {
  feedCount: number;
  isFeedPending: boolean;
  feedStartedAt?: number;
  fartCount: number;
  canFeed: boolean;
  isFinished: boolean;
  onFeed: () => void;
};

type Drag = { x: number; y: number; isOverPig: boolean };

const BASKET_PIXELS = [
  "..oooooooooooooooo..",
  ".ollllllllllllllllo.",
  "oooooooooooooooooooo",
  "oawawawawawawawawawo",
  ".owawawawawawawawo.",
  ".oawawawawawawawao.",
  "..oaaaaaaaaaaaaao..",
  "...ooooooooooooo...",
];
const BASKET_COLORS = { o: "fill-coin-ink", l: "fill-lemon", a: "fill-latte", w: "fill-peach" };

function isOverPig(pig: HTMLDivElement | null, x: number, y: number) {
  const bounds = pig?.getBoundingClientRect();
  return (
    bounds !== undefined && x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom
  );
}

export function PigFartFeedingBoard({
  feedCount,
  isFeedPending,
  feedStartedAt,
  fartCount,
  canFeed,
  isFinished,
  onFeed,
}: Props) {
  const pig = useRef<HTMLDivElement>(null);
  const press = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const ignoreClick = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const food = pigFartFood(feedCount);

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (!canFeed || event.button !== 0 || press.current) {
      return;
    }
    ignoreClick.current = false;
    press.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const origin = press.current;
    if (!origin || origin.pointerId !== event.pointerId) {
      return;
    }
    const { clientX: x, clientY: y } = event;
    if (!ignoreClick.current && Math.hypot(x - origin.x, y - origin.y) < 6) {
      return;
    }
    ignoreClick.current = true;
    setDrag({ x, y, isOverPig: isOverPig(pig.current, x, y) });
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    if (press.current?.pointerId !== event.pointerId) {
      return;
    }
    const droppedOnPig = ignoreClick.current && isOverPig(pig.current, event.clientX, event.clientY);
    cancelDrag(event);
    if (canFeed && droppedOnPig) {
      onFeed();
    }
  }

  function cancelDrag(event: PointerEvent<HTMLButtonElement>) {
    if (press.current?.pointerId === event.pointerId) {
      press.current = null;
      setDrag(null);
    }
  }

  const activeDrag = canFeed ? drag : null;
  return (
    <div className="grid justify-items-center gap-3">
      <div ref={pig} aria-label="Pig" role="img">
        <PigFartPig
          feedCount={feedCount + Number(isFeedPending)}
          feedStartedAt={feedStartedAt}
          fartCount={fartCount}
          isFoodNear={activeDrag?.isOverPig}
        />
      </div>
      <div role="group" aria-label="Food basket" className="relative grid h-24 w-32 place-items-center">
        <PixelArt
          pixels={BASKET_PIXELS}
          colors={BASKET_COLORS}
          scale={6}
          className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2"
        />
        {!isFinished && (
          <button
            type="button"
            disabled={!canFeed}
            aria-label={`Feed the pig ${food.name.toLowerCase()}`}
            className="absolute top-2 left-1/2 grid size-12 -translate-x-1/2 touch-none place-items-center select-none before:hidden after:hidden hover:z-20 focus-visible:z-20 enabled:cursor-grab enabled:active:cursor-grabbing"
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={cancelDrag}
            onLostPointerCapture={cancelDrag}
            onClick={(event) => {
              event.stopPropagation();
              if (canFeed && (event.detail === 0 || !ignoreClick.current)) {
                onFeed();
              }
              ignoreClick.current = false;
            }}
          >
            <span className={activeDrag || isFeedPending ? "invisible" : undefined}>
              <FoodSprite feedCount={feedCount} />
            </span>
          </button>
        )}
      </div>
      {activeDrag &&
        createPortal(
          <span
            aria-hidden="true"
            className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2"
            style={{ left: activeDrag.x, top: activeDrag.y }}
          >
            <FoodSprite feedCount={feedCount} />
          </span>,
          document.body,
        )}
    </div>
  );
}

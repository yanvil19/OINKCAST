import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";

import {
  cardOffsetFor,
  directionOf,
  isFarEnoughToSwipe,
  isSidewaysDrag,
  isUpDownScroll,
  tiltFor,
  type SwipeDirection,
} from "./swipeMath";

// How long a card takes to fly off the screen after a swipe.
export const FLY_AWAY_MS = 250;
const SPRING_BACK_MS = 200;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
// Pressing on a text or number field selects text there instead of dragging the card.
const NO_DRAG_SELECTOR = "input:not([type=radio]), textarea, select";

/** Resting in place, following a finger, or flying off the screen after a swipe. */
type CardMotion = "resting" | "dragging" | "flying";

/** A press on the card that may turn into a drag. */
type Press = {
  pointerId: number;
  startX: number;
  startY: number;
};

type Options = {
  /** False at the first or last card: the card springs back instead of flying away. */
  canGo: (direction: SwipeDirection) => boolean;
  /** Called once the card has flown away (right away with reduced motion). */
  onSwiped: (direction: SwipeDirection) => void;
};

/**
 * Swiping a card left or right, like a deck of cards in a dating app (FRONTEND.md section 9).
 * Works with a finger, a pen or a mouse. Spread `cardHandlers` and `cardStyle` on the card;
 * `swipe(direction)` sends it away from a button.
 */
export function useCardSwipe({ canGo, onSwiped }: Options) {
  const [motion, setMotion] = useState<CardMotion>("resting");
  const [offsetX, setOffsetX] = useState(0);
  const pressRef = useRef<Press | null>(null);
  // A drag ends with a click on whatever is under the finger. That click shouldn't count.
  const wasDraggedRef = useRef(false);
  const flyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flyTimerRef.current !== null) {
        window.clearTimeout(flyTimerRef.current);
      }
    };
  }, []);

  function swipe(direction: SwipeDirection) {
    if (motion === "flying") {
      return;
    }
    if (!canGo(direction)) {
      springBack();
      return;
    }
    if (window.matchMedia(REDUCED_MOTION_QUERY).matches) {
      finishSwipe(direction);
      return;
    }

    // Far enough that the card leaves the screen, wherever it started.
    const flyDistance = window.innerWidth * 1.5;
    setMotion("flying");
    setOffsetX(direction === "left" ? -flyDistance : flyDistance);
    flyTimerRef.current = window.setTimeout(() => finishSwipe(direction), FLY_AWAY_MS);
  }

  function finishSwipe(direction: SwipeDirection) {
    flyTimerRef.current = null;
    setMotion("resting");
    setOffsetX(0);
    onSwiped(direction);
  }

  function springBack() {
    setMotion("resting");
    setOffsetX(0);
  }

  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    const isMainButton = event.button === 0;
    const startsOnTextField =
      event.target instanceof Element && event.target.closest(NO_DRAG_SELECTOR) !== null;
    if (!isMainButton || startsOnTextField || motion === "flying") {
      return;
    }
    pressRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY };
    wasDraggedRef.current = false;
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const press = pressRef.current;
    if (press === null || press.pointerId !== event.pointerId) {
      return;
    }
    const distanceX = event.clientX - press.startX;
    const distanceY = event.clientY - press.startY;

    if (motion !== "dragging") {
      if (isUpDownScroll(distanceX, distanceY)) {
        // The page is scrolling: this press isn't a swipe.
        pressRef.current = null;
        return;
      }
      if (!isSidewaysDrag(distanceX, distanceY)) {
        return;
      }
      // Keep getting the moves even when the finger leaves the card.
      event.currentTarget.setPointerCapture(event.pointerId);
      wasDraggedRef.current = true;
      setMotion("dragging");
    }

    setOffsetX(cardOffsetFor(distanceX, canGo(directionOf(distanceX))));
  }

  function handlePointerUp(event: PointerEvent<HTMLElement>) {
    const press = pressRef.current;
    if (press === null || press.pointerId !== event.pointerId) {
      return;
    }
    pressRef.current = null;
    if (motion !== "dragging") {
      return;
    }

    const distanceX = event.clientX - press.startX;
    if (isFarEnoughToSwipe(distanceX)) {
      swipe(directionOf(distanceX));
      return;
    }
    springBack();
  }

  function handlePointerCancel() {
    pressRef.current = null;
    if (motion === "dragging") {
      springBack();
    }
  }

  function handleClickCapture(event: MouseEvent<HTMLElement>) {
    if (!wasDraggedRef.current) {
      return;
    }
    wasDraggedRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  let transition = `transform ${SPRING_BACK_MS}ms ease-out`;
  if (motion === "dragging") {
    transition = "none";
  } else if (motion === "flying") {
    transition = `transform ${FLY_AWAY_MS}ms ease-in`;
  }
  const cardStyle: CSSProperties = {
    transform: `translateX(${offsetX}px) rotate(${tiltFor(offsetX)}deg)`,
    transition,
  };

  return {
    isDragging: motion === "dragging",
    cardStyle,
    cardHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      onClickCapture: handleClickCapture,
    },
    swipe,
  };
}

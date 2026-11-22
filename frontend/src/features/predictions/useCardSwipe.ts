import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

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
const FLY_AWAY_TRANSITION = `transform ${FLY_AWAY_MS}ms ease-in`;
const SPRING_BACK_TRANSITION = "transform 200ms ease-out";
// While a finger drags the card, it follows right away.
const FOLLOW_TRANSITION = "none";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
// Pressing on a text or number field selects text there instead of dragging the card.
const NO_DRAG_SELECTOR = "input:not([type=radio]), textarea, select";

/** Resting in place, following a finger, or flying off the screen after a swipe. */
export type CardMotion = "resting" | "dragging" | "flying";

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
 * Works with a finger, a pen or a mouse. Put `cardRef` and `cardHandlers` on the card;
 * `swipe(direction)` sends it away from a button.
 *
 * The card moves by setting its transform straight on the element, at most once a frame. React
 * doesn't render the card again for each pointer move: the card holds a whole prediction, and
 * rendering it on every move made the drag lag behind the finger. React only hears about the
 * few changes of `motion` (a drag starts, it's let go, the card flies away).
 */
export function useCardSwipe({ canGo, onSwiped }: Options) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [motion, setMotion] = useState<CardMotion>("resting");
  // The handlers read the motion from here: the state only changes after React renders again.
  const motionRef = useRef<CardMotion>("resting");
  const pressRef = useRef<Press | null>(null);
  // A drag ends with a click on whatever is under the finger. That click shouldn't count.
  const wasDraggedRef = useRef(false);
  const followFrameRef = useRef<number | null>(null);
  const latestOffsetRef = useRef(0);
  const flyTimerRef = useRef<number | null>(null);
  // The card that was just swiped away, until the deck shows another one.
  const swipedCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (followFrameRef.current !== null) {
        window.cancelAnimationFrame(followFrameRef.current);
      }
      if (flyTimerRef.current !== null) {
        window.clearTimeout(flyTimerRef.current);
      }
    };
  }, []);

  // After a swipe the deck shows the next card, which starts at rest. If the same card is still
  // on top (the list changed while it was flying), bring it back before the screen updates.
  useLayoutEffect(() => {
    const swipedCard = swipedCardRef.current;
    if (swipedCard === null || motion !== "resting") {
      return;
    }
    swipedCardRef.current = null;
    if (cardRef.current === swipedCard) {
      moveCard(0, SPRING_BACK_TRANSITION);
    }
  });

  function changeMotion(newMotion: CardMotion) {
    motionRef.current = newMotion;
    setMotion(newMotion);
  }

  function moveCard(offsetX: number, transition: string) {
    const card = cardRef.current;
    if (card === null) {
      return;
    }
    card.style.transition = transition;
    card.style.transform = `translateX(${offsetX}px) rotate(${tiltFor(offsetX)}deg)`;
  }

  /** Move the card under the finger on the next frame. Many moves in one frame draw only once. */
  function followPointer(offsetX: number) {
    latestOffsetRef.current = offsetX;
    if (followFrameRef.current !== null) {
      return;
    }
    followFrameRef.current = window.requestAnimationFrame(() => {
      followFrameRef.current = null;
      moveCard(latestOffsetRef.current, FOLLOW_TRANSITION);
    });
  }

  function stopFollowingPointer() {
    if (followFrameRef.current !== null) {
      window.cancelAnimationFrame(followFrameRef.current);
      followFrameRef.current = null;
    }
  }

  function swipe(direction: SwipeDirection) {
    if (motionRef.current === "flying") {
      return;
    }
    stopFollowingPointer();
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
    changeMotion("flying");
    moveCard(direction === "left" ? -flyDistance : flyDistance, FLY_AWAY_TRANSITION);
    flyTimerRef.current = window.setTimeout(() => finishSwipe(direction), FLY_AWAY_MS);
  }

  function finishSwipe(direction: SwipeDirection) {
    flyTimerRef.current = null;
    swipedCardRef.current = cardRef.current;
    changeMotion("resting");
    onSwiped(direction);
  }

  function springBack() {
    changeMotion("resting");
    moveCard(0, SPRING_BACK_TRANSITION);
  }

  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    const isMainButton = event.button === 0;
    const startsOnTextField =
      event.target instanceof Element && event.target.closest(NO_DRAG_SELECTOR) !== null;
    if (!isMainButton || startsOnTextField || motionRef.current === "flying") {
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

    if (motionRef.current !== "dragging") {
      if (isUpDownScroll(distanceX, distanceY)) {
        // The page is scrolling: this press isn't a swipe.
        pressRef.current = null;
        return;
      }
      if (!isSidewaysDrag(distanceX, distanceY)) {
        return;
      }
      startDragging(event);
    }

    followPointer(cardOffsetFor(distanceX, canGo(directionOf(distanceX))));
  }

  function startDragging(event: PointerEvent<HTMLElement>) {
    // Keep getting the moves even when the finger leaves the card.
    event.currentTarget.setPointerCapture(event.pointerId);
    // A mouse press on text starts selecting it. The drag takes over instead.
    window.getSelection()?.removeAllRanges();
    wasDraggedRef.current = true;
    changeMotion("dragging");
  }

  function handlePointerUp(event: PointerEvent<HTMLElement>) {
    const press = pressRef.current;
    if (press === null || press.pointerId !== event.pointerId) {
      return;
    }
    pressRef.current = null;
    if (motionRef.current !== "dragging") {
      return;
    }

    const distanceX = event.clientX - press.startX;
    if (isFarEnoughToSwipe(distanceX)) {
      swipe(directionOf(distanceX));
      return;
    }
    stopFollowingPointer();
    springBack();
  }

  function handlePointerCancel() {
    pressRef.current = null;
    if (motionRef.current === "dragging") {
      stopFollowingPointer();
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

  return {
    motion,
    cardRef,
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

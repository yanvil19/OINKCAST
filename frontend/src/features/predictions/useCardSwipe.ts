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
const SPRING_BACK_MS = 200;
const FLY_AWAY_TRANSITION = `transform ${FLY_AWAY_MS}ms ease-in`;
const SPRING_BACK_TRANSITION = `transform ${SPRING_BACK_MS}ms ease-out`;
// While a finger drags the card, it follows right away.
const FOLLOW_TRANSITION = "none";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
// Pressing on a text or number field selects text there instead of dragging the card.
const NO_DRAG_SELECTOR = "input:not([type=radio]), textarea, select";

/** The card under the top one that shows while the top card moves away. */
export type CardUnderneath = "next" | "previous";

// A swipe to the left brings the next card, a swipe to the right the one before.
const CARD_BROUGHT_BY: Record<SwipeDirection, CardUnderneath> = {
  left: "next",
  right: "previous",
};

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
 * Works with a finger, a pen or a mouse. Put `deckRef` on the deck, `cardRef` and
 * `cardHandlers` on the top card; `swipe(direction)` sends it away from a button.
 *
 * Nothing here makes React render during a drag: the card holds a whole prediction, and
 * rendering it on every pointer move made the drag lag behind the finger. Instead:
 * - the top card moves by setting its transform straight on the element, at most once a frame;
 * - `data-motion` on the top card says "dragging" or "flying" (for the cursor and its layer);
 * - `data-revealing` on the deck says which card underneath to show ("next" or "previous").
 * React only renders once a swipe is done, to put the new card on top.
 */
export function useCardSwipe({ canGo, onSwiped }: Options) {
  const deckRef = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  // Counting finished swipes makes React render once after each one, even when the deck stays
  // on the same card, so the layout effect below always tidies up the card that flew away.
  const [, setFinishedSwipeCount] = useState(0);
  const motionRef = useRef<CardMotion>("resting");
  const cardUnderneathRef = useRef<CardUnderneath | null>(null);
  const pressRef = useRef<Press | null>(null);
  // A drag ends with a click on whatever is under the finger. That click shouldn't count.
  const wasDraggedRef = useRef(false);
  const followFrameRef = useRef<number | null>(null);
  const latestOffsetRef = useRef(0);
  const flyTimerRef = useRef<number | null>(null);
  const hideUnderneathTimerRef = useRef<number | null>(null);
  // The card that was just swiped away, until React has put the next one on top.
  const swipedCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (followFrameRef.current !== null) {
        window.cancelAnimationFrame(followFrameRef.current);
      }
      if (flyTimerRef.current !== null) {
        window.clearTimeout(flyTimerRef.current);
      }
      if (hideUnderneathTimerRef.current !== null) {
        window.clearTimeout(hideUnderneathTimerRef.current);
      }
    };
  }, []);

  // After a swipe the card that was underneath is on top, right where it was showing. Before
  // the screen updates: put the swiped card back in place (it's now hidden under the new top
  // card) and hide the cards underneath again.
  useLayoutEffect(() => {
    const swipedCard = swipedCardRef.current;
    if (swipedCard === null) {
      return;
    }
    swipedCardRef.current = null;
    delete swipedCard.dataset.motion;
    if (cardRef.current === swipedCard) {
      // Still on top: the list changed while it was flying. Bring it back.
      moveCard(0, SPRING_BACK_TRANSITION);
    } else {
      swipedCard.style.transform = "";
      swipedCard.style.transition = "";
    }
    showUnderneath(null);
  });

  function changeMotion(newMotion: CardMotion) {
    motionRef.current = newMotion;
    const card = cardRef.current;
    if (card === null) {
      return;
    }
    if (newMotion === "resting") {
      delete card.dataset.motion;
    } else {
      card.dataset.motion = newMotion;
    }
  }

  function showUnderneath(cardUnderneath: CardUnderneath | null) {
    if (cardUnderneathRef.current === cardUnderneath) {
      return;
    }
    cardUnderneathRef.current = cardUnderneath;
    const deck = deckRef.current;
    if (deck === null) {
      return;
    }
    if (cardUnderneath === null) {
      delete deck.dataset.revealing;
    } else {
      deck.dataset.revealing = cardUnderneath;
    }
  }

  /** Show the card the top card is moving toward, if there is one. */
  function showCardBroughtBy(direction: SwipeDirection) {
    if (canGo(direction)) {
      showUnderneath(CARD_BROUGHT_BY[direction]);
    } else {
      showUnderneath(null);
    }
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

  function keepShowingUnderneath() {
    if (hideUnderneathTimerRef.current !== null) {
      window.clearTimeout(hideUnderneathTimerRef.current);
      hideUnderneathTimerRef.current = null;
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
    keepShowingUnderneath();
    if (window.matchMedia(REDUCED_MOTION_QUERY).matches) {
      finishSwipe(direction);
      return;
    }

    // Far enough that the card leaves the screen, wherever it started.
    const flyDistance = window.innerWidth * 1.5;
    showCardBroughtBy(direction);
    changeMotion("flying");
    moveCard(direction === "left" ? -flyDistance : flyDistance, FLY_AWAY_TRANSITION);
    flyTimerRef.current = window.setTimeout(() => finishSwipe(direction), FLY_AWAY_MS);
  }

  function finishSwipe(direction: SwipeDirection) {
    flyTimerRef.current = null;
    motionRef.current = "resting";
    swipedCardRef.current = cardRef.current;
    onSwiped(direction);
    setFinishedSwipeCount((count) => count + 1);
  }

  function springBack() {
    changeMotion("resting");
    moveCard(0, SPRING_BACK_TRANSITION);
    // The card underneath stays until the top card is back in place over it.
    keepShowingUnderneath();
    hideUnderneathTimerRef.current = window.setTimeout(() => {
      hideUnderneathTimerRef.current = null;
      showUnderneath(null);
    }, SPRING_BACK_MS);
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

    const direction = directionOf(distanceX);
    showCardBroughtBy(direction);
    followPointer(cardOffsetFor(distanceX, canGo(direction)));
  }

  function startDragging(event: PointerEvent<HTMLElement>) {
    // Keep getting the moves even when the finger leaves the card.
    event.currentTarget.setPointerCapture(event.pointerId);
    // A mouse press on text starts selecting it. The drag takes over instead.
    window.getSelection()?.removeAllRanges();
    wasDraggedRef.current = true;
    keepShowingUnderneath();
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
    deckRef,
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

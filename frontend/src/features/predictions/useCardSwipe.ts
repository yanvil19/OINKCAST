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

// A swiped card swings out to the side, then tucks back in under the new top card, like moving
// the top card of a deck to the bottom.
export const SWING_OUT_MS = 200;
export const TUCK_UNDER_MS = 300;
const SWING_OUT_TRANSITION = `transform ${SWING_OUT_MS}ms ease-out`;
const TUCK_UNDER_TRANSITION = `transform ${TUCK_UNDER_MS}ms ease-in-out`;
const SPRING_BACK_MS = 200;
const SPRING_BACK_TRANSITION = `transform ${SPRING_BACK_MS}ms ease-out`;
// While a finger drags the card, it follows right away.
const FOLLOW_TRANSITION = "none";
// How far the card swings out: this share of its width, enough to come out from the deck.
const SWING_OUT_SHARE = 0.6;
// Tucked under the new top card it's a little smaller, so none of its edges show around it.
const TUCKED_SCALE = 0.95;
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

/**
 * Resting in place, following a finger, swinging out after a swipe, or (the swiped card,
 * now under the new top card) tucking in. No new swipe starts while a card swings out; one
 * that starts while a card tucks in finishes the tuck at once.
 */
type CardMotion = "resting" | "dragging" | "swinging-out" | "tucking";

/** A press on the card that may turn into a drag. */
type Press = {
  pointerId: number;
  startX: number;
  startY: number;
};

type Options = {
  /** False when there's no other card to go to: the card springs back instead. */
  canGo: (direction: SwipeDirection) => boolean;
  /** Called once the card has swung out (right away with reduced motion). */
  onSwiped: (direction: SwipeDirection) => void;
};

/**
 * Swiping a card left or right, like a deck of cards in a dating app (FRONTEND.md section 9).
 * Works with a finger, a pen or a mouse. Put `deckRef` on the deck, `cardRef` and
 * `cardHandlers` on the top card; `swipe(direction)` does the same from a button.
 *
 * Nothing here makes React render during a drag: the card holds a whole prediction, and
 * rendering it on every pointer move made the drag lag behind the finger. Instead:
 * - the cards move by setting their transform straight on the element, at most once a frame;
 * - `data-motion` on the top card says "dragging" or "swinging-out" (cursor and layer);
 * - `data-revealing` on the deck says which card underneath to show ("next" or "previous");
 * - `data-tucking` on the swiped card keeps it in sight while it tucks under the new top card.
 * React only renders once a swipe is done, to put the new card on top.
 */
export function useCardSwipe({ canGo, onSwiped }: Options) {
  const deckRef = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  // Counting finished swipes makes React render once after each one, even when the deck stays
  // on the same card, so the layout effect below always takes care of the swiped card.
  const [, setFinishedSwipeCount] = useState(0);
  const motionRef = useRef<CardMotion>("resting");
  const cardUnderneathRef = useRef<CardUnderneath | null>(null);
  const pressRef = useRef<Press | null>(null);
  // A drag ends with a click on whatever is under the finger. That click shouldn't count.
  const wasDraggedRef = useRef(false);
  const followFrameRef = useRef<number | null>(null);
  const latestOffsetRef = useRef(0);
  const swingOutTimerRef = useRef<number | null>(null);
  const tuckUnderTimerRef = useRef<number | null>(null);
  const hideUnderneathTimerRef = useRef<number | null>(null);
  // The card that was just swiped, until React has put the next one on top.
  const swipedCardRef = useRef<HTMLDivElement | null>(null);
  // The swiped card while it tucks in under the new top card.
  const tuckingCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (followFrameRef.current !== null) {
        window.cancelAnimationFrame(followFrameRef.current);
      }
      for (const timer of [swingOutTimerRef, tuckUnderTimerRef, hideUnderneathTimerRef]) {
        if (timer.current !== null) {
          window.clearTimeout(timer.current);
        }
      }
    };
  }, []);

  // After a swipe the card that was showing underneath is on top. Before the screen updates,
  // send the swiped card (now one of the cards underneath) on its way under the deck.
  useLayoutEffect(() => {
    const swipedCard = swipedCardRef.current;
    if (swipedCard === null) {
      return;
    }
    swipedCardRef.current = null;
    delete swipedCard.dataset.motion;
    showUnderneath(null);

    if (cardRef.current === swipedCard) {
      // Still on top: the list changed while it was swinging out. Bring it back.
      motionRef.current = "resting";
      placeCard(swipedCard, 0, SPRING_BACK_TRANSITION);
      return;
    }
    if (prefersReducedMotion()) {
      motionRef.current = "resting";
      clearPlacement(swipedCard);
      return;
    }
    tuckUnder(swipedCard);
  });

  function prefersReducedMotion(): boolean {
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
  }

  function changeMotion(newMotion: CardMotion) {
    motionRef.current = newMotion;
    const card = cardRef.current;
    if (card === null) {
      return;
    }
    if (newMotion === "dragging" || newMotion === "swinging-out") {
      card.dataset.motion = newMotion;
    } else {
      delete card.dataset.motion;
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

  /** Move a card sideways (tilting the way it goes), and shrink it when it's tucked under. */
  function placeCard(card: HTMLElement, offsetX: number, transition: string, scale = 1) {
    let transform = `translateX(${offsetX}px) rotate(${tiltFor(offsetX)}deg)`;
    if (scale !== 1) {
      transform = `${transform} scale(${scale})`;
    }
    card.style.transition = transition;
    card.style.transform = transform;
  }

  function clearPlacement(card: HTMLElement) {
    card.style.transform = "";
    card.style.transition = "";
  }

  function moveTopCard(offsetX: number, transition: string) {
    const card = cardRef.current;
    if (card !== null) {
      placeCard(card, offsetX, transition);
    }
  }

  /** Move the card under the finger on the next frame. Many moves in one frame draw only once. */
  function followPointer(offsetX: number) {
    latestOffsetRef.current = offsetX;
    if (followFrameRef.current !== null) {
      return;
    }
    followFrameRef.current = window.requestAnimationFrame(() => {
      followFrameRef.current = null;
      moveTopCard(latestOffsetRef.current, FOLLOW_TRANSITION);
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

  function isSwingingOut(): boolean {
    return motionRef.current === "swinging-out";
  }

  function swipe(direction: SwipeDirection) {
    if (isSwingingOut()) {
      return;
    }
    finishTuckingNow();
    stopFollowingPointer();
    if (!canGo(direction)) {
      springBack();
      return;
    }
    keepShowingUnderneath();
    if (prefersReducedMotion()) {
      finishSwipe(direction);
      return;
    }

    const card = cardRef.current;
    const swingOutDistance = (card?.offsetWidth ?? 0) * SWING_OUT_SHARE;
    showCardBroughtBy(direction);
    changeMotion("swinging-out");
    moveTopCard(direction === "left" ? -swingOutDistance : swingOutDistance, SWING_OUT_TRANSITION);
    swingOutTimerRef.current = window.setTimeout(() => finishSwipe(direction), SWING_OUT_MS);
  }

  function finishSwipe(direction: SwipeDirection) {
    swingOutTimerRef.current = null;
    motionRef.current = "tucking";
    swipedCardRef.current = cardRef.current;
    onSwiped(direction);
    setFinishedSwipeCount((count) => count + 1);
  }

  /** The swiped card slides back in under the new top card, smaller, and is hidden there. */
  function tuckUnder(swipedCard: HTMLDivElement) {
    swipedCard.dataset.tucking = "";
    tuckingCardRef.current = swipedCard;
    // React just moved the card under the deck. Let the browser see where it is now, so it
    // slides from the side instead of jumping straight to the middle.
    void swipedCard.offsetWidth;
    placeCard(swipedCard, 0, TUCK_UNDER_TRANSITION, TUCKED_SCALE);
    tuckUnderTimerRef.current = window.setTimeout(finishTuckingNow, TUCK_UNDER_MS);
  }

  /** Hide the tucking card under the deck now: when its time is up, or a new swipe starts. */
  function finishTuckingNow() {
    if (tuckUnderTimerRef.current !== null) {
      window.clearTimeout(tuckUnderTimerRef.current);
      tuckUnderTimerRef.current = null;
    }
    const tuckingCard = tuckingCardRef.current;
    if (tuckingCard === null) {
      return;
    }
    tuckingCardRef.current = null;
    delete tuckingCard.dataset.tucking;
    clearPlacement(tuckingCard);
    if (motionRef.current === "tucking") {
      motionRef.current = "resting";
    }
  }

  function springBack() {
    changeMotion("resting");
    moveTopCard(0, SPRING_BACK_TRANSITION);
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
    if (!isMainButton || startsOnTextField || isSwingingOut()) {
      return;
    }
    finishTuckingNow();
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

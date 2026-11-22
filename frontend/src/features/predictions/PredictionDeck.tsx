import { useEffect, useState } from "react";

import type { Prediction } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { ArrowLeftIcon, ArrowRightIcon } from "../../components/Icons";
import { joinClassNames } from "../../components/joinClassNames";
import { PredictionCard } from "./PredictionCard";
import type { SwipeDirection } from "./swipeMath";
import { useCardSwipe, type CardMotion } from "./useCardSwipe";

// Load the next page while there are still this many cards left to swipe through.
const LOAD_MORE_WHEN_CARDS_LEFT = 2;
// The card before peeks out on the left of the top card and the next one on the right: a
// Surface card behind it, a little shorter, sticking out 12px (the deck's side padding).
const PEEK_CLASSES = "absolute inset-y-4 rounded-xl border border-line bg-surface";
const PREVIOUS_PEEK_CLASSES = "left-0 right-6";
const NEXT_PEEK_CLASSES = "right-0 left-6";
const TOP_CARD_CLASSES = "relative touch-pan-y";
// While it moves, the card gets its own layer: the browser slides it without redrawing the
// prediction on every frame. At rest it doesn't need one.
const MOVING_CLASSES = "will-change-transform";
// While dragging, the card shows a grabbing hand and its text isn't selected by the drag.
const DRAGGING_CLASSES = "cursor-grabbing select-none will-change-transform";

type Props = {
  /** The active predictions loaded so far, newest first. */
  predictions: Prediction[];
  /** How many there are in all, loaded or not. */
  totalCount: number;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  room: RoomDetail;
  /** The server's clock right now, in milliseconds (useServerNow). */
  serverNow: number;
  canManage: boolean;
};

/** The side a card peeks out from, and slides in from when it comes on top. */
type CardSide = "left" | "right";

/**
 * Which card is on top: its prediction, where it was in case it leaves the list, and the side
 * it came in from (null for the first card shown, which doesn't slide in).
 */
type TopCard = {
  predictionId: number | null;
  index: number;
  cameFrom: CardSide | null;
};

/**
 * The active predictions as a deck of cards (FRONTEND.md section 9): one at a time, with the
 * one before peeking out on the left and the next one on the right. Swipe left for the next
 * prediction and right for the one before, or use the buttons under the deck.
 */
export function PredictionDeck({
  predictions,
  totalCount,
  hasMore,
  isLoadingMore,
  onLoadMore,
  room,
  serverNow,
  canManage,
}: Props) {
  const [topCard, setTopCard] = useState<TopCard>({
    predictionId: predictions[0]?.id ?? null,
    index: 0,
    cameFrom: null,
  });
  const topIndex = findTopIndex(predictions, topCard);
  const lastIndex = predictions.length - 1;

  function canGo(direction: SwipeDirection): boolean {
    if (direction === "left") {
      return topIndex < lastIndex;
    }
    return topIndex > 0;
  }

  function showCard(index: number, cameFrom: CardSide) {
    const prediction = predictions[index];
    if (prediction !== undefined) {
      setTopCard({ predictionId: prediction.id, index, cameFrom });
    }
  }

  // A swipe to the left sends the card away on the left: the next card, peeking out on the
  // right, slides in from there. A swipe to the right brings back the card from the left.
  function showCardAfterSwipe(direction: SwipeDirection) {
    if (direction === "left") {
      showCard(topIndex + 1, "right");
      return;
    }
    showCard(topIndex - 1, "left");
  }

  const { motion, cardRef, cardHandlers, swipe } = useCardSwipe({
    canGo,
    onSwiped: showCardAfterSwipe,
  });

  // Get the next page before the player runs out of cards.
  const cardsLeft = lastIndex - topIndex;
  const shouldLoadMore = hasMore && !isLoadingMore && cardsLeft < LOAD_MORE_WHEN_CARDS_LEFT;
  useEffect(() => {
    if (shouldLoadMore) {
      onLoadMore();
    }
  }, [shouldLoadMore, onLoadMore]);

  const topPrediction = predictions[topIndex];
  if (topPrediction === undefined) {
    return null;
  }
  const hasCardBefore = canGo("right");
  const hasCardAfter = canGo("left");
  const position = `${topIndex + 1} of ${totalCount}`;

  return (
    <section aria-roledescription="carousel" aria-label="Active predictions" className="space-y-4">
      {/* Room on both sides of the top card for the cards peeking out. Always both sides, so
          the top card doesn't shift at the first or last card. */}
      <div className="relative px-3">
        {hasCardBefore && (
          <div
            aria-hidden="true"
            data-testid="previous-card-peek"
            className={joinClassNames(PEEK_CLASSES, PREVIOUS_PEEK_CLASSES)}
          />
        )}
        {hasCardAfter && (
          <div
            aria-hidden="true"
            data-testid="next-card-peek"
            className={joinClassNames(PEEK_CLASSES, NEXT_PEEK_CLASSES)}
          />
        )}

        <div
          key={topPrediction.id}
          role="group"
          aria-roledescription="slide"
          aria-label={position}
          ref={cardRef}
          className={joinClassNames(TOP_CARD_CLASSES, classesWhile(motion))}
          {...cardHandlers}
        >
          <div className={slideInClasses(topCard.cameFrom)}>
            <PredictionCard
              prediction={topPrediction}
              coin={room.coin}
              serverNow={serverNow}
              canPick={room.my_role !== null}
              canManage={canManage}
            />
          </div>
        </div>
      </div>

      {totalCount > 1 && (
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="secondary"
            aria-label="Previous prediction"
            disabled={!canGo("right")}
            onClick={() => swipe("right")}
          >
            <ArrowLeftIcon />
          </Button>
          <div className="text-center">
            <p aria-live="polite" className="mono-label text-ink-soft">
              {position}
            </p>
            <p className="text-sm text-ink-faint">Swipe the card to see more.</p>
          </div>
          <Button
            variant="secondary"
            aria-label="Next prediction"
            disabled={!canGo("left")}
            onClick={() => swipe("left")}
          >
            <ArrowRightIcon />
          </Button>
        </div>
      )}
    </section>
  );
}

/** The new top card slides in from the side it was peeking out from. */
function slideInClasses(cameFrom: CardSide | null): string | undefined {
  if (cameFrom === "right") {
    return "motion-safe:animate-deck-enter-from-right";
  }
  if (cameFrom === "left") {
    return "motion-safe:animate-deck-enter-from-left";
  }
  return undefined;
}

function classesWhile(motion: CardMotion): string | undefined {
  if (motion === "dragging") {
    return DRAGGING_CLASSES;
  }
  if (motion === "flying") {
    return MOVING_CLASSES;
  }
  return undefined;
}

/**
 * The top card's place in the list. Live updates can move it (a new prediction on top) or take
 * it away (it got its result): then the card that took its place is on top.
 */
function findTopIndex(predictions: Prediction[], topCard: TopCard): number {
  const currentIndex = predictions.findIndex((prediction) => prediction.id === topCard.predictionId);
  if (currentIndex !== -1) {
    return currentIndex;
  }
  return Math.max(0, Math.min(topCard.index, predictions.length - 1));
}

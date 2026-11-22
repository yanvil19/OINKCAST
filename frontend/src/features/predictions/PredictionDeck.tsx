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
// At most two cards peek out under the top one.
const MOST_CARDS_BEHIND = 2;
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

/** Which card is on top: its prediction, and where it was in case it leaves the list. */
type TopCard = {
  predictionId: number | null;
  index: number;
};

/**
 * The active predictions as a deck of cards (FRONTEND.md section 9): one at a time, with the
 * next ones peeking out underneath. Swipe left for the next prediction and right for the one
 * before, or use the buttons under the deck.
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
  const [topCard, setTopCard] = useState<TopCard>({ predictionId: predictions[0]?.id ?? null, index: 0 });
  const topIndex = findTopIndex(predictions, topCard);
  const lastIndex = predictions.length - 1;

  function canGo(direction: SwipeDirection): boolean {
    if (direction === "left") {
      return topIndex < lastIndex;
    }
    return topIndex > 0;
  }

  function showCard(index: number) {
    const prediction = predictions[index];
    if (prediction !== undefined) {
      setTopCard({ predictionId: prediction.id, index });
    }
  }

  const { motion, cardRef, cardHandlers, swipe } = useCardSwipe({
    canGo,
    onSwiped: (direction) => showCard(direction === "left" ? topIndex + 1 : topIndex - 1),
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
  const cardsBehind = Math.min(MOST_CARDS_BEHIND, cardsLeft);
  const position = `${topIndex + 1} of ${totalCount}`;

  return (
    <section aria-roledescription="carousel" aria-label="Active predictions" className="space-y-4">
      {/* Room under the top card for the cards peeking out below it. */}
      <div className="relative pb-4">
        {cardsBehind >= 2 && (
          <div
            aria-hidden="true"
            className="absolute inset-x-6 top-4 bottom-0 rounded-xl border border-line bg-surface"
          />
        )}
        {cardsBehind >= 1 && (
          <div
            aria-hidden="true"
            className="absolute inset-x-3 top-2 bottom-2 rounded-xl border border-line bg-page shadow-card"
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
          <div className="motion-safe:animate-deck-enter">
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

import { useEffect, useState } from "react";

import type { Prediction } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { ArrowLeftIcon, ArrowRightIcon } from "../../components/Icons";
import { joinClassNames } from "../../components/joinClassNames";
import { PredictionCard } from "./PredictionCard";
import type { SwipeDirection } from "./swipeMath";
import { useCardSwipe, type CardUnderneath } from "./useCardSwipe";

// Load the next page while there are still this many cards left to swipe through.
const LOAD_MORE_WHEN_CARDS_LEFT = 2;
// The card before peeks out on the left of the top card and the next one on the right: a
// Surface card behind it, a little shorter, sticking out 12px (the deck's side padding).
const PEEK_CLASSES = "absolute inset-y-4 rounded-xl border border-line bg-surface";
const PREVIOUS_PEEK_CLASSES = "left-0 right-6";
const NEXT_PEEK_CLASSES = "right-0 left-6";
// The top card sits above the cards underneath. useCardSwipe marks it with `data-motion` while
// it moves: then it gets its own layer, so the browser slides it without drawing it again.
const TOP_CARD_CLASSES =
  "relative z-10 touch-pan-y data-motion:will-change-transform data-[motion=dragging]:cursor-grabbing data-[motion=dragging]:select-none";
// The cards before and after wait under the top card, in the same place, out of sight and cut
// to the top card's height. While the top card moves toward a side, the card it brings shows
// (useCardSwipe sets `data-revealing` on the deck).
const UNDER_CARD_CLASSES = "invisible absolute inset-x-3 inset-y-0 overflow-hidden rounded-xl";
const UNDER_CARD_SHOWN_CLASSES: Record<CardUnderneath, string> = {
  previous: "group-data-[revealing=previous]/deck:visible",
  next: "group-data-[revealing=next]/deck:visible",
};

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

/** A card in the deck: the top one, or one waiting under it. */
type DeckCard = {
  prediction: Prediction;
  place: "top" | CardUnderneath;
};

/**
 * The active predictions as a deck of cards (FRONTEND.md section 9): one at a time, with the
 * one before peeking out on the left and the next one on the right. Swipe left for the next
 * prediction and right for the one before, or use the buttons under the deck. As soon as the
 * top card is dragged, the card it brings shows underneath.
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

  const { deckRef, cardRef, cardHandlers, swipe } = useCardSwipe({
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

  if (predictions[topIndex] === undefined) {
    return null;
  }
  const hasCardBefore = canGo("right");
  const hasCardAfter = canGo("left");
  const position = `${topIndex + 1} of ${totalCount}`;
  const deckCards = cardsAround(predictions, topIndex);

  return (
    <section
      ref={deckRef}
      aria-roledescription="carousel"
      aria-label="Active predictions"
      className="group/deck space-y-4"
    >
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

        {/* Keyed by prediction and kept in list order, so after a swipe the card that was
            underneath becomes the top card as it is, without being drawn from scratch. */}
        {deckCards.map(({ prediction, place }) => {
          const card = (
            <PredictionCard
              prediction={prediction}
              coin={room.coin}
              serverNow={serverNow}
              canPick={room.my_role !== null}
              canManage={canManage}
            />
          );

          if (place === "top") {
            return (
              <div
                key={prediction.id}
                ref={cardRef}
                role="group"
                aria-roledescription="slide"
                aria-label={position}
                className={TOP_CARD_CLASSES}
                {...cardHandlers}
              >
                {card}
              </div>
            );
          }
          return (
            <div
              key={prediction.id}
              aria-hidden="true"
              inert
              data-testid={`${place}-card-underneath`}
              className={joinClassNames(UNDER_CARD_CLASSES, UNDER_CARD_SHOWN_CLASSES[place])}
            >
              {card}
            </div>
          );
        })}
      </div>

      {totalCount > 1 && (
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="secondary"
            aria-label="Previous prediction"
            disabled={!hasCardBefore}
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
            disabled={!hasCardAfter}
            onClick={() => swipe("left")}
          >
            <ArrowRightIcon />
          </Button>
        </div>
      )}
    </section>
  );
}

/** The top card with the cards right before and after it, in list order. */
function cardsAround(predictions: Prediction[], topIndex: number): DeckCard[] {
  const deckCards: DeckCard[] = [];
  const previousPrediction = predictions[topIndex - 1];
  const topPrediction = predictions[topIndex];
  const nextPrediction = predictions[topIndex + 1];

  if (previousPrediction !== undefined) {
    deckCards.push({ prediction: previousPrediction, place: "previous" });
  }
  if (topPrediction !== undefined) {
    deckCards.push({ prediction: topPrediction, place: "top" });
  }
  if (nextPrediction !== undefined) {
    deckCards.push({ prediction: nextPrediction, place: "next" });
  }
  return deckCards;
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

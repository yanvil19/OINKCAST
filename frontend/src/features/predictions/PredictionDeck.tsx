import { useEffect, useState, type ReactNode } from "react";

import { PIG_FART_KEY } from "../../api/minigames";
import type { Prediction } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { ArrowLeftIcon, ArrowRightIcon } from "../../components/Icons";
import { joinClassNames } from "../../components/joinClassNames";
import type { DeckPredictions } from "./deckPages";
import { PredictionCard } from "./PredictionCard";
import { isPredictionLocked } from "./predictionLock";
import type { SwipeDirection } from "./swipeMath";
import { useCardSwipe, type CardUnderneath } from "./useCardSwipe";

// The top card sits above the cards underneath. useCardSwipe marks it with `data-motion` while
// it moves: then it gets its own layer, so the browser slides it without drawing it again.
const TOP_CARD_CLASSES =
  "relative z-10 touch-pan-y data-motion:will-change-transform data-[motion=dragging]:cursor-grabbing data-[motion=dragging]:select-none";
// The cards before and after wait under the top card, in the same place, out of sight and cut
// to the top card's height. While the top card moves toward a side, the card it brings shows
// (useCardSwipe sets `data-revealing` on the deck). A swiped card stays in sight while it
// tucks in under the new top card (`data-tucking`).
const UNDER_CARD_CLASSES =
  "invisible absolute inset-0 overflow-hidden rounded-xl data-tucking:visible data-tucking:will-change-transform";
const UNDER_CARD_SHOWN_CLASSES: Record<CardUnderneath, string> = {
  previous: "group-data-[revealing=previous]/deck:visible",
  next: "group-data-[revealing=next]/deck:visible",
};

type Props = {
  /** The active predictions loaded so far. */
  predictions: DeckPredictions;
  /** How many there are in all, loaded or not. */
  totalCount: number;
  /** Told where the top card is in the whole deck, so the pages around it get loaded. */
  onTopIndexChange: (topIndex: number) => void;
  room: RoomDetail;
  /** The server's clock right now, in milliseconds (useServerNow). */
  serverNow: number;
  canManage: boolean;
  empty: ReactNode;
};

/** Which card is on top: its prediction, and where it was in case it leaves the list. */
type TopCard = {
  prediction: Prediction | undefined;
  index: number;
};

/** A card in the deck: the top one, or one waiting under it for a swipe that brings it. */
type DeckCard = {
  prediction: Prediction;
  index: number;
  isTop: boolean;
  /** Which swipes show it underneath. With two predictions, the other one is both. */
  broughtBy: CardUnderneath[];
};

/**
 * The active predictions as a deck of cards (FRONTEND.md section 9), one at a time. Swipe left
 * for the next prediction and right for the one before, or use the buttons under the deck. As
 * soon as the top card is dragged, the card it brings shows underneath; a swiped card tucks in
 * under the deck. The deck loops: after the last prediction comes the first again.
 */
export function PredictionDeck({
  predictions,
  totalCount,
  onTopIndexChange,
  room,
  serverNow,
  canManage,
  empty,
}: Props) {
  const [topCard, setTopCard] = useState<TopCard>({
    prediction: predictions.get(0),
    index: 0,
  });
  const topIndex = findTopIndex(predictions, totalCount, topCard);
  const topPrediction = predictions.get(topIndex);
  const previousPrediction = topCard.prediction;
  // A finished Pig Fart moves to Past before its feeding animation can finish.
  const retainedPigFart =
    previousPrediction?.minigame?.game === PIG_FART_KEY &&
    previousPrediction.id !== topPrediction?.id &&
    isPredictionLocked(previousPrediction, serverNow)
      ? previousPrediction
      : undefined;
  if (
    !retainedPigFart &&
    topPrediction !== undefined &&
    (topPrediction !== previousPrediction || topIndex !== topCard.index)
  ) {
    // Another card got on top without a swipe: the last one left the list, or this one was
    // still loading. From now on it's the one that stays on top, whatever is posted.
    setTopCard({ prediction: topPrediction, index: topIndex });
  }

  /** The card a swipe brings, or null when there's no other card, or it's still loading. */
  function indexBroughtBy(direction: SwipeDirection): number | null {
    if (retainedPigFart || totalCount < 2) {
      return null;
    }
    const step = direction === "left" ? 1 : -1;
    // Adding the total first keeps the card before the first one (-1) in the deck: it's the last.
    const index = (topIndex + step + totalCount) % totalCount;
    return predictions.has(index) ? index : null;
  }

  function canGo(direction: SwipeDirection): boolean {
    return indexBroughtBy(direction) !== null;
  }

  function showCardBroughtBy(direction: SwipeDirection) {
    const index = indexBroughtBy(direction);
    if (index === null) {
      return;
    }
    const prediction = predictions.get(index);
    if (prediction !== undefined) {
      setTopCard({ prediction, index });
    }
  }

  const { deckRef, cardRef, cardHandlers, swipe } = useCardSwipe({
    canGo,
    onSwiped: showCardBroughtBy,
  });

  // Swipes move the top card, and so do live updates (a new prediction pushes it down).
  useEffect(() => onTopIndexChange(topIndex), [topIndex, onTopIndexChange]);

  if (!retainedPigFart && totalCount === 0) {
    return empty;
  }
  if (!retainedPigFart && topPrediction === undefined) {
    return <p className="text-ink-soft">Loading...</p>;
  }
  const position = retainedPigFart ? "Finished Pig Fart" : `${topIndex + 1} of ${totalCount}`;
  const deckCards = retainedPigFart
    ? [{ prediction: retainedPigFart, index: topIndex, isTop: true, broughtBy: [] }]
    : cardsAround(predictions, topIndex, {
        previous: indexBroughtBy("right"),
        next: indexBroughtBy("left"),
      });

  return (
    <section
      ref={deckRef}
      aria-roledescription="carousel"
      aria-label="Active predictions"
      className="group/deck space-y-4"
    >
      <div className="relative">
        {/* Keyed by prediction and kept in list order, so after a swipe the card that was
            underneath becomes the top card as it is, without being drawn from scratch. */}
        {deckCards.map(({ prediction, isTop, broughtBy }) => {
          const card = (
            <PredictionCard
              prediction={prediction}
              coin={room.coin}
              serverNow={serverNow}
              canPick={room.my_role !== null}
              canManage={canManage}
              onDismissPigFart={
                retainedPigFart ? () => setTopCard({ prediction: topPrediction, index: topIndex }) : undefined
              }
            />
          );

          if (isTop) {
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
              data-testid="card-underneath"
              className={joinClassNames(
                UNDER_CARD_CLASSES,
                ...broughtBy.map((cardUnderneath) => UNDER_CARD_SHOWN_CLASSES[cardUnderneath]),
              )}
            >
              {card}
            </div>
          );
        })}
      </div>

      {!retainedPigFart && totalCount > 1 && (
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

type IndexesUnderneath = Record<CardUnderneath, number | null>;

/**
 * The top card with the cards a swipe would bring, in list order (so swiping never moves the
 * cards around in the page). With two predictions, the one before and the one after are the
 * same card, so it's listed once.
 */
function cardsAround(
  predictions: DeckPredictions,
  topIndex: number,
  indexesUnderneath: IndexesUnderneath,
): DeckCard[] {
  const deckCardsByIndex = new Map<number, DeckCard>();

  const topPrediction = predictions.get(topIndex);
  if (topPrediction !== undefined) {
    deckCardsByIndex.set(topIndex, {
      prediction: topPrediction,
      index: topIndex,
      isTop: true,
      broughtBy: [],
    });
  }

  const cardsUnderneath: CardUnderneath[] = ["previous", "next"];
  for (const cardUnderneath of cardsUnderneath) {
    const index = indexesUnderneath[cardUnderneath];
    if (index === null || index === topIndex) {
      continue;
    }
    const alreadyListed = deckCardsByIndex.get(index);
    if (alreadyListed !== undefined) {
      alreadyListed.broughtBy.push(cardUnderneath);
      continue;
    }
    const prediction = predictions.get(index);
    if (prediction !== undefined) {
      deckCardsByIndex.set(index, { prediction, index, isTop: false, broughtBy: [cardUnderneath] });
    }
  }

  return [...deckCardsByIndex.values()].sort((first, second) => first.index - second.index);
}

/**
 * The top card's place in the list. Live updates can move it (a new prediction on top) or take
 * it away (it got its result): then the card that took its place is on top.
 */
function findTopIndex(predictions: DeckPredictions, totalCount: number, topCard: TopCard): number {
  for (const [index, prediction] of predictions) {
    if (prediction.id === topCard.prediction?.id) {
      return index;
    }
  }
  return Math.max(0, Math.min(topCard.index, totalCount - 1));
}

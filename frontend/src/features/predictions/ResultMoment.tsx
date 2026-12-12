import { useEffect, useEffectEvent } from "react";
import { createPortal } from "react-dom";

import { CoinIcon } from "../../components/CoinIcon";
import { PiggyFace } from "../../components/PiggyFace";
import type { PixelDesign } from "../../components/pixelDesign";

/** A result that just came in for one of my picks. */
export type MyResult = {
  predictionId: number;
  question: string;
  isWin: boolean;
};

type Props = {
  result: MyResult;
  /** The room's coin, or null for the default coin. */
  coin: PixelDesign | null;
  onDone: () => void;
};

// The message stays a little longer than the falling pieces (about 1s, STYLES.md section 10).
const MOMENT_SHOWN_MILLISECONDS = 4_000;

const CONFETTI_COLOR_CLASSES = ["bg-mint", "bg-lemon", "bg-bubblegum", "bg-sky", "bg-lavender", "bg-peach"];
const CONFETTI_PIECE_COUNT = 30;
const RAINING_COIN_COUNT = 10;
// Pieces start up to this long after the first one, so they don't fall in a straight line.
const MOST_START_DELAY_MILLISECONDS = 450;

type FallingPiece = {
  leftPercent: number;
  delayMilliseconds: number;
};

/**
 * Spread pieces across the screen without Math.random, so every render draws the same picture:
 * stepping by numbers that don't divide 100 (or the delay) scatters them evenly.
 */
function spreadPieces(count: number, leftStep: number, delayStep: number): FallingPiece[] {
  const pieces: FallingPiece[] = [];
  for (let index = 0; index < count; index += 1) {
    pieces.push({
      leftPercent: (index * leftStep) % 100,
      delayMilliseconds: (index * delayStep) % MOST_START_DELAY_MILLISECONDS,
    });
  }
  return pieces;
}

const CONFETTI_PIECES = spreadPieces(CONFETTI_PIECE_COUNT, 37, 53);
const RAINING_COINS = spreadPieces(RAINING_COIN_COUNT, 23, 97);

/**
 * The win and lose moments (STYLES.md section 10). A win rains pixel confetti and the room's
 * coins over the page while the piggy hops for joy; a loss shows the sad piggy shaking its head.
 * With reduced motion only the message shows. It goes away by itself, and never blocks clicks.
 */
export function ResultMoment({ result, coin, onDone }: Props) {
  const finish = useEffectEvent(onDone);

  useEffect(() => {
    const timer = setTimeout(finish, MOMENT_SHOWN_MILLISECONDS);
    return () => clearTimeout(timer);
  }, []);

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {result.isWin && <FallingConfettiAndCoins coin={coin} />}
      <div className="absolute inset-x-4 top-20 flex justify-center">
        <ResultMessage result={result} />
      </div>
    </div>,
    document.body,
  );
}

function ResultMessage({ result }: { result: MyResult }) {
  // Fades in (the only motion left with reduced motion turned on).
  const fadeInClasses = "transition-opacity duration-300 starting:opacity-0";

  if (result.isWin) {
    return (
      <div
        role="status"
        className={`card-surface flex w-full max-w-sm items-center gap-4 p-4 text-ink shadow-card ${fadeInClasses}`}
      >
        <PiggyFace scale={3} mood="cheering" className="shrink-0 motion-safe:animate-piggy-cheer" />
        <div>
          <p className="mb-1 inline-block rounded-sm bg-mint px-2 font-pixel text-xl text-on-pastel">
            You called it!
          </p>
          <p className="text-sm break-words text-ink-soft">{result.question}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      className={`card-surface flex w-full max-w-sm items-center gap-4 p-4 text-ink shadow-card ${fadeInClasses}`}
    >
      <PiggyFace scale={3} mood="sad" className="shrink-0 motion-safe:animate-piggy-shake" />
      <div>
        <p className="font-pixel text-xl">Not this time.</p>
        <p className="text-sm break-words text-ink-soft">{result.question}</p>
      </div>
    </div>
  );
}

/** Decorative, and turned off for people who prefer less motion. */
function FallingConfettiAndCoins({ coin }: { coin: PixelDesign | null }) {
  return (
    <div aria-hidden="true" className="motion-reduce:hidden">
      {CONFETTI_PIECES.map((piece, index) => (
        <span
          key={`confetti-${index}`}
          className={`absolute top-0 size-2 animate-confetti-fall ${CONFETTI_COLOR_CLASSES[index % CONFETTI_COLOR_CLASSES.length]}`}
          style={{ left: `${piece.leftPercent}%`, animationDelay: `${piece.delayMilliseconds}ms` }}
        />
      ))}
      {RAINING_COINS.map((piece, index) => (
        <span
          key={`coin-${index}`}
          className="absolute top-0 animate-coin-rain"
          style={{ left: `${piece.leftPercent}%`, animationDelay: `${piece.delayMilliseconds}ms` }}
        >
          <CoinIcon coin={coin} size="medium" />
        </span>
      ))}
    </div>
  );
}

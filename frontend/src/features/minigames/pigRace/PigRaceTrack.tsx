import { useEffect, useEffectEvent, useMemo } from "react";

import { answerColorClass } from "../../../components/answerColors";
import { Button } from "../../../components/Button";
import { Notice } from "../../../components/Notice";
import { PixelArt } from "../../../components/PixelArt";
import { BIG_Z_PIXELS, SMALL_Z_PIXELS, Z_COLORS } from "../../../components/sleepLetters";
import type { MinigameReplayProps } from "../minigameViews";
import { useReplayClock } from "../useReplayClock";
import { columnsToFrontFeet, columnsToSnoutTip, sinkWhenTipped } from "./drawPig";
import { pigActionAt } from "./pigAction";
import {
  describePlace,
  pauseAt,
  placeOf,
  raceDurationMilliseconds,
  readPigRaceReplay,
  shareOfTrackAt,
  stepAt,
  type PigRaceReplay,
} from "./pigRaceReplay";
import { PigSprite } from "./PigSprite";
import { readPigLooks, type PigLooks } from "./pigTraits";

const TRACK_PIG_SCALE = 3;
// Space between the finish line and the end of the lane.
const FINISH_LINE_RIGHT_PX = 12;

// The "zZZ" floats above a sleeping pig, higher than any pig's head and ears lying down.
const SLEEP_LETTERS_BOTTOM_PX = 36;
const SLEEP_LETTER_SCALE = 2;
// A small z, then two big Z letters, each a little higher than the one before.
const SLEEP_LETTERS = [
  { pixels: SMALL_Z_PIXELS, raiseClass: "" },
  { pixels: BIG_Z_PIXELS, raiseClass: "mb-1" },
  { pixels: BIG_Z_PIXELS, raiseClass: "mb-2" },
];

/**
 * The pig race replay (MINIGAMES.md section 3, "Replay"): one lane per pig, and the pigs run
 * exactly as the server's race went. The pigs act out their trips, sniffs and naps
 * (pigAction.ts). With reduced motion it starts at the finish.
 */
export function PigRaceTrack({ prediction, round, outcome, onFinished }: MinigameReplayProps) {
  const replay = useMemo(
    () => readPigRaceReplay(outcome, round.entrants.length),
    [outcome, round.entrants.length],
  );
  const pigNames = round.entrants.map((entrant) => {
    const answer = prediction.answers.find((candidate) => candidate.id === entrant.answer_id);
    return answer?.text ?? "";
  });

  if (replay === null) {
    return <UnreadableRace onFinished={onFinished} />;
  }
  return <RaceTrack replay={replay} round={round} pigNames={pigNames} onFinished={onFinished} />;
}

type UnreadableRaceProps = {
  onFinished: () => void;
};

/** A race this version of the app can't play back. The result still shows on the card. */
function UnreadableRace({ onFinished }: UnreadableRaceProps) {
  const finish = useEffectEvent(onFinished);
  useEffect(() => finish(), []);
  return <Notice tone="info">This race can't be shown here, but its result is on the prediction.</Notice>;
}

type RaceTrackProps = {
  replay: PigRaceReplay;
  round: MinigameReplayProps["round"];
  pigNames: string[];
  onFinished: () => void;
};

function RaceTrack({ replay, round, pigNames, onFinished }: RaceTrackProps) {
  const clock = useReplayClock(raceDurationMilliseconds(replay));
  const step = stepAt(replay, clock.elapsedMilliseconds);
  const pigLooks = useMemo(
    () => round.entrants.map((entrant) => readPigLooks(entrant.traits)),
    [round.entrants],
  );

  const finish = useEffectEvent(onFinished);
  useEffect(() => {
    if (clock.isFinished) {
      finish();
    }
  }, [clock.isFinished]);

  const firstPlaceIndex = replay.finishOrder[0] ?? 0;

  return (
    <div className="space-y-4">
      <ol aria-label="Race track" className="space-y-2">
        {pigLooks.map((looks, pigIndex) => (
          <Lane
            key={round.entrants[pigIndex]?.answer_id ?? pigIndex}
            replay={replay}
            pigIndex={pigIndex}
            pigName={pigNames[pigIndex] ?? ""}
            looks={looks}
            step={step}
          />
        ))}
      </ol>

      {/* Said out loud once the race is over, and shown for everyone. */}
      <p role="status" className="min-h-6 font-medium">
        {clock.isFinished && `${pigNames[firstPlaceIndex]} crossed the finish line first!`}
      </p>

      <div className="flex flex-col gap-3 sm:flex-row">
        {!clock.isFinished && (
          <Button variant="secondary" onClick={clock.skipToEnd}>
            Skip to the end
          </Button>
        )}
        {clock.isFinished && !clock.isMotionReduced && (
          <Button variant="secondary" onClick={clock.playAgain}>
            Watch again
          </Button>
        )}
      </div>
    </div>
  );
}

type LaneProps = {
  replay: PigRaceReplay;
  pigIndex: number;
  pigName: string;
  looks: PigLooks;
  /** Where the race is, with a fraction between steps. */
  step: number;
};

/** One pig's lane: its name and color, the track and the finish line, and the pig on it. */
function Lane({ replay, pigIndex, pigName, looks, step }: LaneProps) {
  const shareOfTrack = shareOfTrackAt(replay, pigIndex, step);
  const hasFinished = shareOfTrack >= 1;
  const action = pigActionAt(pauseAt(replay, pigIndex, step), step, hasFinished);
  // At the finish, the tip of the snout touches the finish line.
  const snoutTipPx = columnsToSnoutTip(looks) * TRACK_PIG_SCALE;
  const runwayWidth = `(100% - ${FINISH_LINE_RIGHT_PX + snoutTipPx}px)`;
  // A pig that trips tips forward over its front feet, where it touches the ground, and is lifted
  // so its snout lands on the grass instead of going into it.
  const tipOverPoint = `${columnsToFrontFeet(looks) * TRACK_PIG_SCALE}px 100%`;
  let liftPx = 0;
  if (action.tiltDegrees > 0) {
    liftPx = sinkWhenTipped(looks, action.tiltDegrees) * TRACK_PIG_SCALE;
  }

  return (
    <li className="space-y-1">
      <p className="flex items-center gap-2 text-sm">
        <span aria-hidden="true" className={`size-3 shrink-0 rounded-full ${answerColorClass(pigIndex)}`} />
        <span className="min-w-0 truncate font-medium">{pigName}</span>
        {hasFinished && (
          <span className="ml-auto mono-label text-ink-soft">{describePlace(placeOf(replay, pigIndex))}</span>
        )}
      </p>
      {/* Grass (Mint) stays the same in both themes, like the pigs' own colors, so their dark
          outlines show in the dark theme too (STYLES.md section 9). */}
      <div aria-hidden="true" className="relative h-16 overflow-hidden rounded-md bg-mint">
        <FinishLine />
        <div className="absolute bottom-1" style={{ left: `calc(${runwayWidth} * ${shareOfTrack})` }}>
          <div
            style={{
              transform: `translateY(-${liftPx}px) rotate(${action.tiltDegrees}deg)`,
              transformOrigin: tipOverPoint,
            }}
          >
            <PigSprite looks={looks} pose={action.pose} scale={TRACK_PIG_SCALE} className="block" />
          </div>
          {action.sleepLetterCount > 0 && (
            <SleepLetters letterCount={action.sleepLetterCount} snoutTipPx={snoutTipPx} />
          )}
        </div>
      </div>
    </li>
  );
}

type SleepLettersProps = {
  /** How many of the letters show, 1 to 3. */
  letterCount: number;
  snoutTipPx: number;
};

/**
 * The "zZZ" above a sleeping pig, ending above its snout. Letters still to come take their
 * space already, so the ones showing don't shift as the next one appears. Coin ink, like the
 * pigs' outlines, so it shows on the grass in both themes.
 */
function SleepLetters({ letterCount, snoutTipPx }: SleepLettersProps) {
  return (
    <div
      data-testid="sleep-letters"
      className="absolute flex -translate-x-full items-end gap-0.5 text-coin-ink"
      style={{ left: `${snoutTipPx}px`, bottom: `${SLEEP_LETTERS_BOTTOM_PX}px` }}
    >
      {SLEEP_LETTERS.map((letter, letterIndex) => {
        const isShowing = letterIndex < letterCount;
        return (
          <PixelArt
            key={letterIndex}
            pixels={letter.pixels}
            colors={Z_COLORS}
            scale={SLEEP_LETTER_SCALE}
            className={`${letter.raiseClass} ${isShowing ? "" : "invisible"}`}
          />
        );
      })}
    </div>
  );
}

/** A dotted line across the lane, where the snouts cross. */
function FinishLine() {
  return (
    <div
      className="absolute inset-y-0 border-r-4 border-dotted border-coin-ink"
      style={{ right: `${FINISH_LINE_RIGHT_PX}px` }}
    />
  );
}

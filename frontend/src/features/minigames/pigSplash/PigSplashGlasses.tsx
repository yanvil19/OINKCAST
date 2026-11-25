import { useMemo } from "react";

import { answerColorClass } from "../../../components/answerColors";
import { entrantNames } from "../entrantNames";
import { MinigameReplayControls } from "../MinigameReplayControls";
import type { MinigameReplayProps } from "../minigameViews";
import { UnreadableReplay } from "../UnreadableReplay";
import { useReplayClock } from "../useReplayClock";
import { floatiePigBodyRows } from "./drawFloatiePig";
import { readFloatiePigLooks, type FloatiePigLooks } from "./floatiePigTraits";
import { glassPictureAt } from "./glassPicture";
import { GlassScene } from "./GlassScene";
import {
  readPigSplashReplay,
  splashDurationMilliseconds,
  splashMomentAt,
  type PigSplashReplay,
  type SplashMoment,
} from "./pigSplashReplay";

const MILLISECONDS_PER_WAVE_STEP = 150;

// As big as fits: whole numbers of screen pixels per art pixel (2, 3 or 4), so the art stays crisp.
// Two big glasses only fit next to each other on phones from 360px wide, which is most of them.
const SMALL_GLASS_CLASS = "w-22";
const GLASS_CLASS_BY_PIG_COUNT: Record<number, string> = {
  2: "w-22 min-[360px]:w-33 sm:w-44",
  3: "w-22 sm:w-44",
  4: "w-22 sm:w-33",
};

/**
 * The pig splash replay (MINIGAMES.md section 4, "Replay"): one glass per pig. The pigs all drop
 * at the same time, then float, kick and sip under their dripping faucets exactly as the server's
 * splash went, until the first glass overflows. With reduced motion it starts at the overflow.
 */
export function PigSplashGlasses({ prediction, round, outcome, onFinished }: MinigameReplayProps) {
  const replay = useMemo(
    () => readPigSplashReplay(outcome, round.entrants.length),
    [outcome, round.entrants.length],
  );

  if (replay === null) {
    return (
      <UnreadableReplay
        message="This splash can't be shown here, but its result is on the prediction."
        onFinished={onFinished}
      />
    );
  }
  return (
    <Glasses
      replay={replay}
      round={round}
      pigNames={entrantNames(prediction, round)}
      onFinished={onFinished}
    />
  );
}

type GlassesProps = {
  replay: PigSplashReplay;
  round: MinigameReplayProps["round"];
  pigNames: string[];
  onFinished: () => void;
};

function Glasses({ replay, round, pigNames, onFinished }: GlassesProps) {
  const clock = useReplayClock(splashDurationMilliseconds(replay));
  const moment = splashMomentAt(replay, clock.elapsedMilliseconds);
  const waveTick = Math.floor(clock.elapsedMilliseconds / MILLISECONDS_PER_WAVE_STEP);
  const pigLooks = useMemo(
    () => round.entrants.map((entrant) => readFloatiePigLooks(entrant.traits)),
    [round.entrants],
  );
  // On a phone, four glasses make two rows of two instead of three and one.
  const rowClass = pigLooks.length === 4 ? "max-w-64 sm:max-w-none" : "";
  const glassClass = GLASS_CLASS_BY_PIG_COUNT[pigLooks.length] ?? SMALL_GLASS_CLASS;

  return (
    <div className="space-y-4">
      <ol
        aria-label="Glasses"
        className={`mx-auto flex flex-wrap justify-center gap-x-1 gap-y-3 sm:gap-x-3 ${rowClass}`}
      >
        {pigLooks.map((looks, pigIndex) => (
          <PigGlass
            key={round.entrants[pigIndex]?.answer_id ?? pigIndex}
            replay={replay}
            pigIndex={pigIndex}
            pigName={pigNames[pigIndex] ?? ""}
            looks={looks}
            moment={moment}
            waveTick={waveTick}
            className={glassClass}
          />
        ))}
      </ol>

      <MinigameReplayControls
        clock={clock}
        resultMessage={`${pigNames[replay.overflowPigIndex]} overflowed its glass first!`}
        onFinished={onFinished}
      />
    </div>
  );
}

type PigGlassProps = {
  replay: PigSplashReplay;
  pigIndex: number;
  pigName: string;
  looks: FloatiePigLooks;
  moment: SplashMoment;
  waveTick: number;
  className: string;
};

/** One pig's glass: its name and color above, and "Overflowed" under the first one to overflow. */
function PigGlass({ replay, pigIndex, pigName, looks, moment, waveTick, className }: PigGlassProps) {
  const picture = glassPictureAt(replay, pigIndex, moment, floatiePigBodyRows(looks));
  const hasOverflowed = picture.spilledRows > 0;

  return (
    <li className={`flex flex-col justify-end gap-1 ${className}`}>
      <p className="flex items-start gap-1.5 text-sm leading-tight">
        <span
          aria-hidden="true"
          className={`mt-0.5 size-3 shrink-0 rounded-full ${answerColorClass(pigIndex)}`}
        />
        <span className="min-w-0 font-medium break-words">{pigName}</span>
      </p>
      <GlassScene looks={looks} picture={picture} waveTick={waveTick} className={className} />
      {/* Takes its space from the start, so the glasses don't move when one overflows. */}
      <p className="min-h-4 text-center mono-label text-ink-soft">{hasOverflowed && "Overflowed"}</p>
    </li>
  );
}

import { useMemo } from "react";

import { answerColorClass } from "../../../components/answerColors";
import { entrantNames } from "../entrantNames";
import type { MinigameLineupProps } from "../minigameViews";
import {
  describeFloatiePig,
  describeFloatiePigTemper,
  readFloatiePigLooks,
  readFloatiePigTemper,
} from "./floatiePigTraits";
import { WAITING_GLASS_PICTURE } from "./glassPicture";
import { GlassScene } from "./GlassScene";

/**
 * The pigs in a splash, on the prediction card (MINIGAMES.md section 4): each pig above its own
 * glass of water, its name, and what changes how deep it floats. After the splash, its temper too.
 */
export function PigSplashLineup({ prediction, round }: MinigameLineupProps) {
  const pigNames = entrantNames(prediction, round);
  const pigs = useMemo(
    () =>
      round.entrants.map((entrant) => ({
        answerId: entrant.answer_id,
        looks: readFloatiePigLooks(entrant.traits),
        temper: readFloatiePigTemper(entrant.traits),
      })),
    [round.entrants],
  );

  return (
    <ul aria-label="The pigs" className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
      {pigs.map((pig, pigIndex) => (
        <li key={pig.answerId} className="flex min-w-0 flex-col items-center gap-2 text-center">
          <GlassScene looks={pig.looks} picture={WAITING_GLASS_PICTURE} className="w-22" />
          <div className="w-full min-w-0 space-y-1">
            <p className="font-medium break-words">
              <span
                aria-hidden="true"
                className={`mr-2 inline-block size-3 rounded-full ${answerColorClass(pigIndex)}`}
              />
              {pigNames[pigIndex]}
            </p>
            <p className="text-sm text-ink-soft">{describeFloatiePig(pig.looks)}</p>
            {pig.temper !== null && (
              <p className="text-sm text-ink-soft">{describeFloatiePigTemper(pig.temper)}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

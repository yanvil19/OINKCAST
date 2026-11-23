import { useMemo } from "react";

import { answerColorClass } from "../../../components/answerColors";
import type { MinigameLineupProps } from "../minigameViews";
import { PigSprite } from "./PigSprite";
import { describePigBody, describePigTemper, readPigLooks, readPigTemper } from "./pigTraits";

const LINEUP_PIG_SCALE = 2;

/**
 * The pigs in a race, on the prediction card (MINIGAMES.md section 3): each pig's picture, name
 * and the body parts that change how it runs. After the race, its temper too.
 */
export function PigRaceLineup({ prediction, round }: MinigameLineupProps) {
  const pigs = useMemo(
    () =>
      round.entrants.map((entrant) => ({
        answerId: entrant.answer_id,
        looks: readPigLooks(entrant.traits),
        temper: readPigTemper(entrant.traits),
      })),
    [round.entrants],
  );

  return (
    <ul aria-label="The pigs" className="grid gap-3 sm:grid-cols-2">
      {pigs.map((pig, pigIndex) => {
        const answer = prediction.answers.find((candidate) => candidate.id === pig.answerId);
        return (
          <li key={pig.answerId} className="flex items-center gap-3 rounded-lg bg-surface p-3">
            <div className="shrink-0 rounded-md bg-mint p-1">
              <PigSprite looks={pig.looks} scale={LINEUP_PIG_SCALE} />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="flex items-center gap-2 font-medium break-words">
                <span
                  aria-hidden="true"
                  className={`size-3 shrink-0 rounded-full ${answerColorClass(pigIndex)}`}
                />
                {answer?.text}
              </p>
              <p className="text-sm text-ink-soft">{describePigBody(pig.looks)}</p>
              {pig.temper !== null && (
                <p className="text-sm text-ink-soft">{describePigTemper(pig.temper)}</p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

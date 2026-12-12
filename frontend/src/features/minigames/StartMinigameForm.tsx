import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";

import { describeApiError } from "../../api/client";
import { startMinigame, type MinigameInfo, type NewMinigameRound } from "../../api/minigames";
import type { RoomDetail } from "../../api/rooms";
import type { SiteLimits } from "../../api/siteConfig";
import { Button } from "../../components/Button";
import { CHOICE_CHIP_CLASSES } from "../../components/choiceChip";
import { describeDuration } from "../../components/describeCount";
import { Loader } from "../../components/Loader";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { useSiteConfig } from "../../hooks/useSiteConfig";
import { predictionListQueryKey } from "../predictions/predictionQueries";
import {
  chosenTimerSeconds,
  presetsWithinLimits,
  startingTimerDraft,
  type TimerDraft,
} from "../predictions/predictionTimer";
import { TimerField } from "../predictions/TimerField";
import { MinigameChoice } from "./MinigameChoice";
import { useMinigames } from "./minigameQueries";
import { findMinigameView } from "./minigameViews";

type Props = {
  room: RoomDetail;
  /** After the round started (the form is done). */
  onStarted: () => void;
  onClose: () => void;
};

/**
 * "Minigames" for the room's owner and mods (MINIGAMES.md section 2): choose a minigame, how
 * many entrants and how long picks stay open. The round shows up as a new prediction.
 */
export function StartMinigameForm({ room, onStarted, onClose }: Props) {
  const siteConfig = useSiteConfig();
  const minigames = useMinigames();

  if (minigames.error) {
    return (
      <Modal title="Minigames" onClose={onClose} width="wide">
        <Notice tone="error">{describeApiError(minigames.error)}</Notice>
      </Modal>
    );
  }
  if (!minigames.data || !siteConfig.data) {
    return (
      <Modal title="Minigames" onClose={onClose} width="wide">
        <Loader message="Getting ready..." />
      </Modal>
    );
  }

  // Only the games this app knows how to show.
  const shownMinigames = minigames.data.filter((minigame) => findMinigameView(minigame.key) !== null);
  if (shownMinigames.length === 0) {
    return (
      <Modal title="Minigames" onClose={onClose} width="wide">
        <p className="text-ink-soft">No minigames right now. Check back soon!</p>
      </Modal>
    );
  }
  return (
    <MinigameFields
      room={room}
      minigames={shownMinigames}
      limits={siteConfig.data.limits}
      onStarted={onStarted}
      onClose={onClose}
    />
  );
}

type FieldsProps = Props & {
  /** At least one. */
  minigames: MinigameInfo[];
  limits: SiteLimits;
};

function MinigameFields({ room, minigames, limits, onStarted, onClose }: FieldsProps) {
  const queryClient = useQueryClient();
  const entrantGroupName = useId();
  const [choice, setChoice] = useState({ game: minigames[0]?.key, entrantCount: minigames[0]?.default_entrants });
  const chosenIndex = Math.max(0, minigames.findIndex((minigame) => minigame.key === choice.game));
  const chosenMinigame = minigames[chosenIndex];
  const timerPresets = presetsWithinLimits(
    limits.prediction_timer_min_seconds,
    limits.prediction_timer_max_seconds,
  );
  const [timer, setTimer] = useState<TimerDraft>(() => startingTimerDraft(timerPresets));
  const [timerError, setTimerError] = useState<string | null>(null);

  const shortestTimer = describeDuration(limits.prediction_timer_min_seconds);
  const longestTimer = describeDuration(limits.prediction_timer_max_seconds);

  const start = useMutation({
    mutationFn: (newRound: NewMinigameRound) => startMinigame(room.id, newRound),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: predictionListQueryKey(room.id, "active") });
      onStarted();
    },
  });

  if (chosenMinigame === undefined) {
    return null;
  }
  const gameKey = chosenMinigame.key;
  const view = findMinigameView(gameKey);
  if (view === null) {
    return null;
  }

  const entrantCount =
    choice.game === gameKey ? choice.entrantCount ?? chosenMinigame.default_entrants : chosenMinigame.default_entrants;

  function navigateMinigames(direction: -1 | 1) {
    const nextIndex = (chosenIndex + direction + minigames.length) % minigames.length;
    const nextGame = minigames[nextIndex];
    if (nextGame) {
      setChoice({ game: nextGame.key, entrantCount: nextGame.default_entrants });
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // A custom timer is typed in minutes, hours or days, so check it here for a clear message.
    const timerSeconds = chosenTimerSeconds(timer);
    const isTimerAllowed =
      timerSeconds !== null &&
      timerSeconds >= limits.prediction_timer_min_seconds &&
      timerSeconds <= limits.prediction_timer_max_seconds;
    if (!isTimerAllowed) {
      setTimerError(`Picks can stay open from ${shortestTimer} to ${longestTimer}.`);
      return;
    }
    setTimerError(null);
    start.mutate({ game: gameKey, entrant_count: entrantCount, timer_seconds: timerSeconds });
  }

  const entrantCountChoices = countsBetween(chosenMinigame.min_entrants, chosenMinigame.max_entrants);

  return (
    <Modal title="Minigames" onClose={onClose} shouldCloseOnScrimClick={false} width="wide">
      <form onSubmit={handleSubmit} className="space-y-6">
        <fieldset className="space-y-3">
          <legend className="mb-4 mono-label text-ink-faint">Minigame</legend>
          <MinigameChoice
            minigame={chosenMinigame}
            thumbnail={view.thumbnail}
            positionLabel={minigames.length > 1 ? `Game ${chosenIndex + 1} of ${minigames.length}` : undefined}
            isStarting={start.isPending}
            onNavigate={navigateMinigames}
          />
        </fieldset>

        <fieldset>
          <legend className="mb-4 mono-label text-ink-faint">{view.entrantCountLegend}</legend>
          <div className="flex flex-wrap gap-2">
            {entrantCountChoices.map((count) => (
              <label key={count} className={CHOICE_CHIP_CLASSES}>
                <input
                  type="radio"
                  name={entrantGroupName}
                  value={count}
                  checked={count === entrantCount}
                  onChange={() => setChoice({ game: gameKey, entrantCount: count })}
                  className="sr-only"
                />
                <span className="font-medium">{count}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <TimerField
          draft={timer}
          presets={timerPresets}
          shortestTimer={shortestTimer}
          longestTimer={longestTimer}
          error={timerError}
          onChange={setTimer}
        />

        {start.error && <Notice tone="error">{describeApiError(start.error)}</Notice>}

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="submit" variant="success" disabled={start.isPending}>
            {start.isPending ? "Starting..." : view.startLabel}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** [2, 3, 4, 5, 6] for 2 and 6. */
function countsBetween(smallest: number, largest: number): number[] {
  const counts: number[] = [];
  for (let count = smallest; count <= largest; count += 1) {
    counts.push(count);
  }
  return counts;
}

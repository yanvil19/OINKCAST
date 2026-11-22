import { useId } from "react";

import { CHOICE_CHIP_CLASSES } from "../../components/choiceChip";
import { Notice } from "../../components/Notice";
import { SegmentedControl, type SegmentOption } from "../../components/SegmentedControl";
import { TextInput } from "../../components/TextInput";
import {
  CUSTOM_TIMER,
  type TimerChoice,
  type TimerDraft,
  type TimerPreset,
  type TimerUnit,
} from "./predictionTimer";

const TIMER_UNIT_OPTIONS: SegmentOption<TimerUnit>[] = [
  { value: "minutes", label: "Minutes" },
  { value: "hours", label: "Hours" },
  { value: "days", label: "Days" },
];

type Props = {
  draft: TimerDraft;
  /** Only the presets inside the server's timer limits. */
  presets: TimerPreset[];
  /** "30 seconds" and "7 days": the limits for a custom timer. */
  shortestTimer: string;
  longestTimer: string;
  error: string | null;
  onChange: (draft: TimerDraft) => void;
};

/**
 * "Picks close in" on the new prediction form (FRONTEND.md section 9): quick choices from 1m
 * to 60m, or "Custom" for a number of minutes, hours or days.
 */
export function TimerField({ draft, presets, shortestTimer, longestTimer, error, onChange }: Props) {
  const groupName = useId();

  function choose(choice: TimerChoice) {
    onChange({ ...draft, choice });
  }

  return (
    <fieldset className="space-y-4">
      <legend className="mb-4 mono-label text-ink-faint">Picks close in</legend>

      <div className="flex flex-wrap gap-2">
        {presets.map((preset) => (
          <label key={preset.id} className={CHOICE_CHIP_CLASSES}>
            <input
              type="radio"
              name={groupName}
              value={preset.id}
              checked={draft.choice === preset.id}
              onChange={() => choose(preset.id)}
              className="sr-only"
            />
            <span aria-hidden="true" className="font-medium">
              {preset.label}
            </span>
            <span className="sr-only">{preset.spokenLabel}</span>
          </label>
        ))}
        <label className={CHOICE_CHIP_CLASSES}>
          <input
            type="radio"
            name={groupName}
            value={CUSTOM_TIMER}
            checked={draft.choice === CUSTOM_TIMER}
            onChange={() => choose(CUSTOM_TIMER)}
            className="sr-only"
          />
          <span className="font-medium">Custom</span>
        </label>
      </div>

      {draft.choice === CUSTOM_TIMER && (
        <CustomTimerFields
          draft={draft}
          shortestTimer={shortestTimer}
          longestTimer={longestTimer}
          onChange={onChange}
        />
      )}

      {error !== null && <Notice tone="error">{error}</Notice>}
    </fieldset>
  );
}

type CustomProps = {
  draft: TimerDraft;
  shortestTimer: string;
  longestTimer: string;
  onChange: (draft: TimerDraft) => void;
};

/** Any timer inside the limits: a number, then Minutes, Hours or Days. */
function CustomTimerFields({ draft, shortestTimer, longestTimer, onChange }: CustomProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-28">
          <TextInput
            label="How long"
            type="number"
            inputMode="numeric"
            name="timer"
            min={1}
            required
            value={draft.customAmount}
            onChange={(event) => onChange({ ...draft, customAmount: event.target.value })}
          />
        </div>
        <SegmentedControl
          label="Time unit"
          options={TIMER_UNIT_OPTIONS}
          value={draft.customUnit}
          onChange={(customUnit) => onChange({ ...draft, customUnit })}
        />
      </div>
      <p className="text-sm text-ink-faint">
        From {shortestTimer} to {longestTimer}.
      </p>
    </div>
  );
}

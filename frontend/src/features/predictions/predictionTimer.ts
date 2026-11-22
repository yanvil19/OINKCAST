import { SECONDS_PER_DAY, SECONDS_PER_HOUR, SECONDS_PER_MINUTE } from "../../components/describeCount";

export type TimerUnit = "minutes" | "hours" | "days";

const SECONDS_PER_TIMER_UNIT: Record<TimerUnit, number> = {
  minutes: SECONDS_PER_MINUTE,
  hours: SECONDS_PER_HOUR,
  days: SECONDS_PER_DAY,
};

export type TimerPresetId = "1m" | "2m" | "10m" | "30m" | "60m";

export type TimerPreset = {
  id: TimerPresetId;
  /** Short, on the chip: "10m". */
  label: string;
  /** What screen readers say instead of the short label: "10 minutes". */
  spokenLabel: string;
  seconds: number;
};

/** The quick timer choices on the new prediction form. "Custom" offers any other timer. */
export const TIMER_PRESETS: TimerPreset[] = [
  { id: "1m", label: "1m", spokenLabel: "1 minute", seconds: 1 * SECONDS_PER_MINUTE },
  { id: "2m", label: "2m", spokenLabel: "2 minutes", seconds: 2 * SECONDS_PER_MINUTE },
  { id: "10m", label: "10m", spokenLabel: "10 minutes", seconds: 10 * SECONDS_PER_MINUTE },
  { id: "30m", label: "30m", spokenLabel: "30 minutes", seconds: 30 * SECONDS_PER_MINUTE },
  { id: "60m", label: "60m", spokenLabel: "60 minutes", seconds: 60 * SECONDS_PER_MINUTE },
];

export const CUSTOM_TIMER = "custom";

/** A preset, or "custom" for a typed amount in minutes, hours or days. */
export type TimerChoice = TimerPresetId | typeof CUSTOM_TIMER;

/** The timer part of the new prediction form, as the player left it. */
export type TimerDraft = {
  choice: TimerChoice;
  customAmount: string;
  customUnit: TimerUnit;
};

const PREFERRED_DEFAULT_PRESET: TimerPresetId = "10m";
const DEFAULT_CUSTOM_AMOUNT = "10";
const DEFAULT_CUSTOM_UNIT: TimerUnit = "minutes";

/**
 * The presets the server would accept. The Super Admin can change the shortest and longest
 * timer in the system settings, so a preset outside them isn't offered.
 */
export function presetsWithinLimits(shortestSeconds: number, longestSeconds: number): TimerPreset[] {
  return TIMER_PRESETS.filter(
    (preset) => preset.seconds >= shortestSeconds && preset.seconds <= longestSeconds,
  );
}

/** 10 minutes when it's allowed, else the first allowed preset, else "Custom". */
export function startingTimerDraft(allowedPresets: TimerPreset[]): TimerDraft {
  let choice: TimerChoice = CUSTOM_TIMER;
  const preferredPreset = allowedPresets.find((preset) => preset.id === PREFERRED_DEFAULT_PRESET);
  const firstPreset = allowedPresets[0];
  if (preferredPreset !== undefined) {
    choice = preferredPreset.id;
  } else if (firstPreset !== undefined) {
    choice = firstPreset.id;
  }
  return { choice, customAmount: DEFAULT_CUSTOM_AMOUNT, customUnit: DEFAULT_CUSTOM_UNIT };
}

/** The timer in seconds: the chosen preset's, or the typed custom amount (null while it isn't valid). */
export function chosenTimerSeconds(draft: TimerDraft): number | null {
  if (draft.choice === CUSTOM_TIMER) {
    return timerToSeconds(draft.customAmount, draft.customUnit);
  }
  const chosenPreset = TIMER_PRESETS.find((preset) => preset.id === draft.choice);
  if (chosenPreset === undefined) {
    return null;
  }
  return chosenPreset.seconds;
}

/** "15" minutes is 900 seconds. Null while the typed amount isn't a whole number above 0. */
export function timerToSeconds(typedAmount: string, unit: TimerUnit): number | null {
  const trimmedAmount = typedAmount.trim();
  if (!/^\d+$/.test(trimmedAmount)) {
    return null;
  }
  const amount = Number(trimmedAmount);
  if (amount === 0) {
    return null;
  }
  return amount * SECONDS_PER_TIMER_UNIT[unit];
}

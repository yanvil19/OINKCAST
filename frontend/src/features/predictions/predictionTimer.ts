import { SECONDS_PER_DAY, SECONDS_PER_HOUR, SECONDS_PER_MINUTE } from "../../components/describeCount";

export type TimerUnit = "minutes" | "hours" | "days";

const SECONDS_PER_TIMER_UNIT: Record<TimerUnit, number> = {
  minutes: SECONDS_PER_MINUTE,
  hours: SECONDS_PER_HOUR,
  days: SECONDS_PER_DAY,
};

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

export const SECONDS_PER_MINUTE = 60;
export const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
export const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;

/** "1 coin", "1,000 coins": the count with the right word for one or many. */
export function countWithWord(count: number, [oneWord, manyWord]: [string, string]): string {
  let word = manyWord;
  if (count === 1) {
    word = oneWord;
  }
  return `${count.toLocaleString("en")} ${word}`;
}

/** Seconds in the biggest whole unit: 30 is "30 seconds", 3600 "1 hour", 5400 "90 minutes", 604800 "7 days". */
export function describeDuration(seconds: number): string {
  if (seconds > 0 && seconds % SECONDS_PER_DAY === 0) {
    return countWithWord(seconds / SECONDS_PER_DAY, ["day", "days"]);
  }
  if (seconds > 0 && seconds % SECONDS_PER_HOUR === 0) {
    return countWithWord(seconds / SECONDS_PER_HOUR, ["hour", "hours"]);
  }
  if (seconds > 0 && seconds % SECONDS_PER_MINUTE === 0) {
    return countWithWord(seconds / SECONDS_PER_MINUTE, ["minute", "minutes"]);
  }
  return countWithWord(seconds, ["second", "seconds"]);
}

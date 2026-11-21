// Times come from the server in UTC and show in the player's own time zone (BACKEND.md
// section 5, "Time Zone").
const DATE_FORMAT = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const DATE_AND_TIME_FORMAT = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

/** "Nov 21, 2026" */
export function formatDate(isoTime: string): string {
  return DATE_FORMAT.format(new Date(isoTime));
}

/** "Nov 21, 2026, 1:50 PM" */
export function formatDateTime(isoTime: string): string {
  return DATE_AND_TIME_FORMAT.format(new Date(isoTime));
}

import type { Prediction } from "../../api/predictions";

/**
 * An open prediction stops taking picks at `locks_at` by the server's clock. The server's
 * `is_locked` was right when it answered; the countdown catches the moment after that.
 */
export function isPredictionLocked(prediction: Prediction, serverNow: number): boolean {
  if (prediction.status !== "open") {
    return false;
  }
  return prediction.is_locked || serverNow >= Date.parse(prediction.locks_at);
}

/**
 * How much of the time for picks is left: 1 right after the prediction is posted, 0 when it
 * locks. Measured on the server's clock, from `created_at` to `locks_at`.
 */
export function shareOfPickTimeLeft(prediction: Prediction, serverNow: number): number {
  const postedAt = Date.parse(prediction.created_at);
  const locksAt = Date.parse(prediction.locks_at);
  const pickTimeMilliseconds = locksAt - postedAt;
  if (pickTimeMilliseconds <= 0) {
    return 0;
  }

  const millisecondsLeft = locksAt - serverNow;
  const shareLeft = millisecondsLeft / pickTimeMilliseconds;
  // The clocks can be a moment apart, so keep the share between empty and full.
  return Math.min(1, Math.max(0, shareLeft));
}

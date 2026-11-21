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

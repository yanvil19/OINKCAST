import type { Me } from "../../api/me";
import type { Prediction } from "../../api/predictions";

/**
 * The most coins I can still put into this prediction: the smaller of my balance and the
 * per-prediction limit minus what I already put in (FRONTEND.md section 9). The server checks
 * it again.
 */
export function mostCoinsToAdd(me: Me, prediction: Prediction): number {
  const coinsAlreadyIn = prediction.my_pick?.amount ?? 0;
  const coinsLeftUnderLimit = me.max_coins_per_pick - coinsAlreadyIn;
  return Math.max(0, Math.min(me.balance, coinsLeftUnderLimit));
}

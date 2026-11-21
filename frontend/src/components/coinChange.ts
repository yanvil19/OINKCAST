import type { CoinChangeReason } from "../api/piggyBank";

// Prediction words only (PROJECT-PROTECTION.md section 3).
export const COIN_CHANGE_REASON_LABELS: Record<CoinChangeReason, string> = {
  welcome: "Welcome coins",
  daily_gift: "Daily gift",
  pick: "Pick",
  reward: "Reward",
  refund: "Coins back",
  admin_adjust: "Fix by Oinkcast",
};

/** "+50" or "-20": the sign says which way the coins went, not only a color (STYLES.md section 12). */
export function formatCoinChange(amount: number): string {
  const amountText = Math.abs(amount).toLocaleString("en");
  if (amount >= 0) {
    return `+${amountText}`;
  }
  return `-${amountText}`;
}

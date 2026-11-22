/** The quick coin amounts on the pick form. "Custom" offers any other amount. */
export const COIN_PRESETS = [50, 250, 1_000, 5_000];

export const CUSTOM_COINS = "custom";

/** A quick amount (in coins), or "custom" for a typed amount. */
export type CoinChoice = number | typeof CUSTOM_COINS;

/**
 * The quick amounts one pick could ever hold for this player. The per-prediction limit comes
 * from the system settings (and is lower for new accounts), so bigger amounts aren't offered.
 */
export function presetsWithinPickLimit(maxCoinsPerPick: number): number[] {
  return COIN_PRESETS.filter((presetCoins) => presetCoins <= maxCoinsPerPick);
}

/** The coins to pick: the chosen quick amount, or the typed one. Null while nothing is chosen. */
export function chosenCoinAmount(choice: CoinChoice | null, customAmountText: string): number | null {
  if (choice === null) {
    return null;
  }
  if (choice === CUSTOM_COINS) {
    return Number(customAmountText);
  }
  return choice;
}

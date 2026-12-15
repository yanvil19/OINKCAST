/** The quick coin amounts on the pick form. "Custom" offers any other amount. */
export const COIN_PRESETS = [50, 250, 1_000, 5_000];

export const CUSTOM_COINS = "custom";

/** A quick amount (in coins), or "custom" for a typed amount. */
export type CoinChoice = number | typeof CUSTOM_COINS;

/** The chosen amount, or null unless the player entered a positive whole number. */
export function chosenCoinAmount(choice: CoinChoice | null, customAmountText: string): number | null {
  if (choice !== CUSTOM_COINS) {
    return choice;
  }
  const digits = customAmountText.trim();
  const amount = Number(digits);
  return /^\d+$/.test(digits) && Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

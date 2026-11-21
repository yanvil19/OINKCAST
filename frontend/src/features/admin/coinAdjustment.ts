// The most coins an Oinkcast Admin can move at once (backend ADMIN_COIN_ADJUSTMENT_LIMIT).
// The Super Admin can move up to the server's LARGEST_COIN_ADJUSTMENT.
const ADMIN_COIN_ADJUSTMENT_LIMIT = 10_000;
const SUPER_ADMIN_COIN_ADJUSTMENT_LIMIT = 1_000_000;

export function coinAdjustmentLimit(isSuperAdmin: boolean): number {
  if (isSuperAdmin) {
    return SUPER_ADMIN_COIN_ADJUSTMENT_LIMIT;
  }
  return ADMIN_COIN_ADJUSTMENT_LIMIT;
}

/** The typed amount as a whole number of coins, or null when it can't be sent (empty, 0, too big, not whole). */
export function parseCoinAdjustment(amountText: string, isSuperAdmin: boolean): number | null {
  const trimmedText = amountText.trim();
  if (trimmedText === "") {
    return null;
  }
  const amount = Number(trimmedText);
  if (!Number.isInteger(amount) || amount === 0) {
    return null;
  }
  if (Math.abs(amount) > coinAdjustmentLimit(isSuperAdmin)) {
    return null;
  }
  return amount;
}

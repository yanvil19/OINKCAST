import { apiRequest } from "./client";

// Field names match the server's JSON (BACKEND.md section 4, "Piggy Bank").

/** The piggy bank after opening the daily gift (POST /api/piggybank/gift). */
export type CollectGiftResult = {
  balance: number;
  gift_ready: boolean;
  next_gift_at: string | null;
  daily_gift_coins: number;
  server_time: string;
  coins_added: number;
};

/**
 * Open the daily gift box. Throws an `ApiError` with `gift_not_ready` when it isn't ready yet,
 * or `maintenance_mode` while gifts are paused.
 */
export function collectDailyGift(): Promise<CollectGiftResult> {
  return apiRequest<CollectGiftResult>("/api/piggybank/gift", { method: "POST" });
}

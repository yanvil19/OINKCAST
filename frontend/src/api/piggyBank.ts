import { apiRequest } from "./client";
import { pageQuery, SHORT_PAGE_SIZE, type Page } from "./pagination";

// Field names match the server's JSON (BACKEND.md section 4, "Piggy Bank").

/** Why coins went in or out of the piggy bank. */
export type CoinChangeReason = "welcome" | "daily_gift" | "pick" | "reward" | "refund" | "admin_adjust";

/** One line of my coin history (GET /api/piggybank/history). Admin notes are never shown. */
export type CoinHistoryEntry = {
  id: number;
  /** Positive when coins came in, negative when they went out. */
  amount: number;
  reason: CoinChangeReason;
  balance_after: number;
  /** The prediction a pick, reward or refund belongs to. */
  prediction: CoinHistoryPrediction | null;
  created_at: string;
};

export type CoinHistoryPrediction = {
  id: number;
  /** "(removed prediction)" when an admin removed it. */
  question: string;
  room_id: number;
  room_name: string;
};

/** My coin history, newest first. */
export function fetchCoinHistory(page: number): Promise<Page<CoinHistoryEntry>> {
  return apiRequest<Page<CoinHistoryEntry>>(`/api/piggybank/history?${pageQuery(page, SHORT_PAGE_SIZE)}`);
}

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

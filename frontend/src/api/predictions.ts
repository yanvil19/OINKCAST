/**
 * Predictions and picks (BACKEND.md section 4, "Predictions"). Field names match the server's
 * JSON. Errors come back as an `ApiError` with the server's code, e.g. `prediction_locked` or
 * `not_enough_coins`.
 */
import { apiRequest } from "./client";
import { pageQuery, type Page } from "./pagination";
import type { UserSummary } from "./rooms";

/** "open" includes locked predictions (open, but past `locks_at`). */
export type PredictionStatus = "open" | "resolved" | "cancelled";

/** Why a prediction was cancelled (everyone got their coins back). */
export type CancelReason = "mod" | "admin" | "overdue" | "room_deleted";

/** The room page's two lists. */
export type PredictionListState = "active" | "past";

export type Answer = {
  id: number;
  text: string;
  order: number;
  total_coins: number;
  picker_count: number;
};

export type MyPick = {
  answer_id: number;
  amount: number;
  /** Coins given back when resolved or refunded. Null while the prediction is open. */
  reward: number | null;
};

export type Prediction = {
  id: number;
  room_id: number;
  question: string;
  /** How the result is decided. Can be empty. */
  rules: string;
  status: PredictionStatus;
  /** Open but past `locks_at`, by the server's clock when this was sent. */
  is_locked: boolean;
  locks_at: string;
  created_at: string;
  created_by: UserSummary;
  answers: Answer[];
  total_coin_pool: number;
  correct_answer_id: number | null;
  resolved_at: string | null;
  cancelled_at: string | null;
  cancel_reason: CancelReason | null;
  /** Everyone got their coins back: cancelled, nobody picked the correct answer, or only one answer had picks. */
  was_refunded: boolean;
  /** When an open prediction is refunded automatically if nobody gives the result. */
  overdue_refund_at: string | null;
  my_pick: MyPick | null;
  server_time: string;
};

/** A room's active (open and locked) or past (resolved and cancelled) predictions, newest first. */
export function fetchRoomPredictions(
  roomId: number,
  state: PredictionListState,
  page: number,
): Promise<Page<Prediction>> {
  return apiRequest<Page<Prediction>>(`/api/rooms/${roomId}/predictions?${pageQuery(page, { state })}`);
}

/** The prediction after my pick, and my new balance. */
export type PickResult = {
  prediction: Prediction;
  balance: number;
};

/**
 * Pick an answer with some coins, or add coins to my pick (always the same answer). Throws
 * `prediction_locked`, `already_picked_other_answer`, `pick_limit_reached` or `not_enough_coins`.
 */
export function makePick(predictionId: number, answerId: number, amount: number): Promise<PickResult> {
  return apiRequest<PickResult>(`/api/predictions/${predictionId}/picks`, {
    method: "POST",
    body: { answer_id: answerId, amount },
  });
}

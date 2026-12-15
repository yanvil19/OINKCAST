/**
 * Predictions and picks (BACKEND.md section 4, "Predictions"). Field names match the server's
 * JSON. Errors come back as an `ApiError` with the server's code, e.g. `prediction_locked` or
 * `not_enough_coins`.
 */
import { apiRequest } from "./client";
import type { MinigameRound } from "./minigames";
import { LONG_PAGE_SIZE, pageQuery, SHORT_PAGE_SIZE, type Page } from "./pagination";
import type { UserSummary } from "./rooms";

/** "open" includes locked predictions (open, but past `locks_at`). */
export type PredictionStatus = "open" | "resolved" | "cancelled";

/** "question": a mod gives the result. "minigame": playing the minigame gives it (MINIGAMES.md). */
export type PredictionKind = "question" | "minigame";

/** Why a prediction was cancelled (everyone got their coins back). */
export type CancelReason = "mod" | "admin" | "overdue" | "room_deleted" | "not_enough_players";

/** The room page's two lists. */
export type PredictionListState = "active" | "past";

/** The server's longest question (DATABASE.md section 6). Longer searches can't match anything. */
export const QUESTION_MAX_LENGTH = 200;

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
  kind: PredictionKind;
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
  /** Everyone got their coins back. */
  was_refunded: boolean;
  /** When an open prediction is refunded automatically if nobody gives the result. */
  overdue_refund_at: string | null;
  my_pick: MyPick | null;
  /** The minigame round, for predictions of kind "minigame". Null otherwise. */
  minigame: MinigameRound | null;
  server_time: string;
};

/** A room's active (open and locked) or past (resolved and cancelled) predictions, newest first. */
export type PredictionPage = Page<Prediction> & { receivedAt: number };

export async function fetchRoomPredictions(
  roomId: number,
  state: PredictionListState,
  search: string,
  page: number,
): Promise<PredictionPage> {
  const filters: Record<string, string> = { state };
  if (search !== "") {
    filters.search = search;
  }
  // Past predictions are a list of tall cards. Active ones are a deck that shows one at a time.
  const pageSize = state === "past" ? SHORT_PAGE_SIZE : LONG_PAGE_SIZE;
  const query = pageQuery(page, pageSize, filters);
  const result = await apiRequest<Page<Prediction>>(`/api/rooms/${roomId}/predictions?${query}`);
  return { ...result, receivedAt: Date.now() };
}

/** One prediction with my pick, for anyone who can see its room. */
export function fetchPrediction(predictionId: number): Promise<Prediction> {
  return apiRequest<Prediction>(`/api/predictions/${predictionId}`);
}

/** The prediction after my pick, and my new balance. */
export type PickResult = {
  prediction: Prediction;
  balance: number;
};

/**
 * Pick an answer with some coins, or add coins to my pick (always the same answer). Throws
 * `prediction_locked`, `already_picked_other_answer`, or `not_enough_coins`.
 */
export function makePick(predictionId: number, answerId: number, amount: number): Promise<PickResult> {
  return apiRequest<PickResult>(`/api/predictions/${predictionId}/picks`, {
    method: "POST",
    body: { answer_id: answerId, amount },
  });
}

export type NewPrediction = {
  question: string;
  answers: string[];
  /** How the result is decided. Can be empty. */
  rules: string;
  /** How long picks stay open. Limits from `/api/config` (`prediction_timer_*_seconds`). */
  timer_seconds: number;
};

/** Make a prediction in a room (owner or mod). Throws `invalid_prediction` with the reason. */
export function createPrediction(roomId: number, newPrediction: NewPrediction): Promise<Prediction> {
  return apiRequest<Prediction>(`/api/rooms/${roomId}/predictions`, { method: "POST", body: newPrediction });
}

/** Close picks now, before the timer ends (owner or mod). */
export function lockPredictionNow(predictionId: number): Promise<Prediction> {
  return apiRequest<Prediction>(`/api/predictions/${predictionId}/lock`, { method: "POST" });
}

/** Give the correct answer and hand out rewards (owner or mod). Locks first if still open. */
export function resolvePrediction(predictionId: number, correctAnswerId: number): Promise<Prediction> {
  return apiRequest<Prediction>(`/api/predictions/${predictionId}/resolve`, {
    method: "POST",
    body: { correct_answer_id: correctAnswerId },
  });
}

/** Cancel and give everyone their coins back (owner or mod). */
export function cancelPrediction(predictionId: number): Promise<Prediction> {
  return apiRequest<Prediction>(`/api/predictions/${predictionId}/cancel`, { method: "POST" });
}

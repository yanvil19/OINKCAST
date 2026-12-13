/**
 * What the room WebSocket sends (BACKEND.md section 6). Field names match the server's JSON.
 * Events carry ids and totals only: never balances, emails or other private data, so the page
 * loads anything else it needs through the normal API.
 */
import { isRecord } from "../api/client";
import type { CancelReason, PredictionKind } from "../api/predictions";
import type { UserSummary } from "../api/rooms";

/** One answer's new running totals after a pick. */
export type AnswerTotalsUpdate = {
  id: number;
  total_coins: number;
  picker_count: number;
};

type PredictionEventBase = {
  prediction_id: number;
  server_time: string;
};

type MemberEvent = {
  member: UserSummary;
  /** The room's member count after this change. */
  member_count: number;
  server_time: string;
};

export type RoomEvent =
  | { type: "connected"; room_id: number; server_time: string }
  | ({ type: "prediction_created" } & PredictionEventBase)
  | ({ type: "pick_made"; answers: AnswerTotalsUpdate[] } & PredictionEventBase)
  | ({ type: "prediction_locked"; locks_at: string } & PredictionEventBase)
  | ({
      type: "prediction_resolved";
      /** "minigame" when playing a minigame gave the result: then there's a replay to watch. */
      kind: PredictionKind;
      minigame_game?: string;
      correct_answer_id: number;
      was_refunded: boolean;
    } & PredictionEventBase)
  | ({ type: "prediction_cancelled"; cancel_reason: CancelReason } & PredictionEventBase)
  | ({ type: "prediction_removed" } & PredictionEventBase)
  | ({ type: "member_joined" } & MemberEvent)
  | ({ type: "member_left" } & MemberEvent)
  | { type: "room_updated"; room_id: number; server_time: string }
  | { type: "room_deleted"; room_id: number; server_time: string };

/**
 * Read one message from the socket. Null for anything that isn't a JSON object with a `type`.
 * Types this page doesn't know are passed on, and the event handler skips them.
 */
export function parseRoomEvent(messageText: string): RoomEvent | null {
  let message: unknown;
  try {
    message = JSON.parse(messageText);
  } catch {
    return null;
  }
  if (!isRecord(message) || typeof message.type !== "string") {
    return null;
  }
  return message as RoomEvent;
}

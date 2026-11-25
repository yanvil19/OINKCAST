/**
 * Reports (BACKEND.md section 4, "Moderation"). Field names match the server's JSON. Errors come
 * back as an `ApiError`: `already_reported` or `nothing_to_report`, each with a friendly message.
 */
import { apiRequest } from "./client";

export type ReportReason = "inappropriate" | "hateful" | "sexual" | "other";

export type DesignReport = {
  reason: ReportReason;
  /** Optional, up to 300 characters. */
  details: string;
};

/** Report a room's coin design to the Oinkcast admins. One open report per person and room. */
export async function reportCoin(roomId: number, report: DesignReport): Promise<void> {
  await apiRequest(`/api/rooms/${roomId}/coin/report`, { method: "POST", body: report });
}

/** Report the frame of a player in this room. One open report per person and player. */
export async function reportFrame(roomId: number, userId: number, report: DesignReport): Promise<void> {
  await apiRequest(`/api/rooms/${roomId}/members/${userId}/frame/report`, { method: "POST", body: report });
}

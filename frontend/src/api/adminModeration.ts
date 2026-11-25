/**
 * Moderation in the admin dashboard (BACKEND.md section 4, "Oinkcast Admin"): reported coins,
 * coin designs waiting for review, text saved while the AI was unavailable, and deleting rooms
 * or cancelling and removing predictions. Field names match the server's JSON.
 */
import type { RoomReference } from "./adminUsers";
import { apiRequest } from "./client";
import { LONG_PAGE_SIZE, pageQuery, type Page } from "./pagination";
import type { ReportReason } from "./reports";
import type { UserSummary } from "./rooms";

/** Open until an admin closes it: "reviewed" means handled, "dismissed" means nothing was wrong. */
export type ReviewStatus = "open" | "reviewed" | "dismissed";
export type ReviewOutcome = "reviewed" | "dismissed";

export type CoinDesignStatus = "approved" | "pending_review" | "rejected";

/** A report about a room's coin. The coin fields are null when the room has no coin design. */
export type AdminReport = {
  id: number;
  room: RoomReference;
  reporter: UserSummary;
  reason: ReportReason;
  details: string;
  status: ReviewStatus;
  created_at: string;
  reviewed_at: string | null;
  coin_design_id: number | null;
  coin_status: CoinDesignStatus | null;
  coin_pixels: (string | null)[] | null;
};

/** A coin design waiting for an admin (the AI flagged it, or the AI was off or unavailable). */
export type PendingCoinDesign = {
  id: number;
  room: RoomReference;
  size: number;
  pixels: (string | null)[];
  /** Why the AI flagged it, or null when the AI didn't check it. */
  ai_flag_reason: string | null;
  updated_at: string;
};

export type FlaggedContentKind = "username" | "room_name" | "prediction";

/** Public text saved while the AI was unavailable, for an admin to check. */
export type FlaggedContentItem = {
  id: number;
  kind: FlaggedContentKind;
  author: UserSummary;
  room: RoomReference | null;
  prediction_id: number | null;
  text: string;
  reason: string;
  status: ReviewStatus;
  created_at: string;
  reviewed_at: string | null;
};

export function fetchReports(page: number, status: ReviewStatus): Promise<Page<AdminReport>> {
  return apiRequest<Page<AdminReport>>(`/api/admin/reports?${pageQuery(page, LONG_PAGE_SIZE, { status })}`);
}

/** Errors: `already_reviewed`. */
export async function resolveReport(reportId: number, status: ReviewOutcome): Promise<void> {
  await apiRequest(`/api/admin/reports/${reportId}/resolve`, { method: "POST", body: { status } });
}

/** Coin designs waiting for review, oldest first. */
export function fetchPendingCoinDesigns(page: number): Promise<Page<PendingCoinDesign>> {
  return apiRequest<Page<PendingCoinDesign>>(
    `/api/admin/coin-designs/pending?${pageQuery(page, LONG_PAGE_SIZE)}`,
  );
}

/** Errors: `coin_design_already_reviewed`, `coin_design_not_found`. */
export async function approveCoinDesign(coinDesignId: number): Promise<void> {
  await apiRequest(`/api/admin/coin-designs/${coinDesignId}/approve`, { method: "POST" });
}

/** The room shows the default coin instead. Also works on an approved coin that was reported. */
export async function rejectCoinDesign(coinDesignId: number): Promise<void> {
  await apiRequest(`/api/admin/coin-designs/${coinDesignId}/reject`, { method: "POST" });
}

export function fetchFlaggedContent(page: number, status: ReviewStatus): Promise<Page<FlaggedContentItem>> {
  return apiRequest<Page<FlaggedContentItem>>(
    `/api/admin/flagged-content?${pageQuery(page, LONG_PAGE_SIZE, { status })}`,
  );
}

/** Errors: `already_reviewed`. */
export async function resolveFlaggedContent(itemId: number, status: ReviewOutcome): Promise<void> {
  await apiRequest(`/api/admin/flagged-content/${itemId}/resolve`, { method: "POST", body: { status } });
}

/** Delete a room (reason required). Its open predictions are cancelled and everyone gets their coins back. */
export async function deleteRoomAsAdmin(roomId: number, reason: string): Promise<void> {
  await apiRequest(`/api/admin/rooms/${roomId}/delete`, { method: "POST", body: { reason } });
}

/** Cancel an open prediction and give everyone their coins back (reason required). */
export async function cancelPredictionAsAdmin(predictionId: number, reason: string): Promise<void> {
  await apiRequest(`/api/admin/predictions/${predictionId}/cancel`, { method: "POST", body: { reason } });
}

/** Hide a prediction everywhere (reason required). Cancels and refunds it first if it's still open. */
export async function removePredictionAsAdmin(predictionId: number, reason: string): Promise<void> {
  await apiRequest(`/api/admin/predictions/${predictionId}/remove`, { method: "POST", body: { reason } });
}

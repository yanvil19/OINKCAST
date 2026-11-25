/**
 * Moderation in the admin dashboard (BACKEND.md section 4, "Oinkcast Admin"): reported coins and
 * frames, designs waiting for review, text saved while the AI was unavailable, and deleting rooms
 * or cancelling and removing predictions. Field names match the server's JSON.
 */
import type { DesignKind } from "../components/defaultDesigns";
import type { PixelDesign } from "../components/pixelDesign";
import type { RoomReference } from "./adminUsers";
import { apiRequest } from "./client";
import { LONG_PAGE_SIZE, pageQuery, type Page } from "./pagination";
import type { ReportReason } from "./reports";
import type { UserSummary } from "./rooms";

/** Open until an admin closes it: "reviewed" means handled, "dismissed" means nothing was wrong. */
export type ReviewStatus = "open" | "reviewed" | "dismissed";
export type ReviewOutcome = "reviewed" | "dismissed";

/** What a report is about. */
export type ReportTarget = "coin_design" | "profile_frame";

/** Where a reported design is now: the owner may have saved another one since. */
export type DesignState = "shown" | "waiting" | "rejected" | "replaced";

export type AdminReport = {
  id: number;
  target: ReportTarget;
  /** The room with the coin, or the room where the reporter saw the player. */
  room: RoomReference;
  /** Whose frame it is. Null for coins. */
  reported_user: UserSummary | null;
  reporter: UserSummary;
  reason: ReportReason;
  details: string;
  status: ReviewStatus;
  created_at: string;
  reviewed_at: string | null;
  design_id: number | null;
  /**
   * The design as the reporter saw it. Null on reports closed before they kept a copy, and for
   * the frame of a deleted account.
   */
  reported_design: PixelDesign | null;
  design_state: DesignState | null;
  /** What everyone sees now, or null for the default design. */
  current_design: PixelDesign | null;
  /** An admin rejected a design of this owner before: the new ones always wait for an admin. */
  needs_admin_review: boolean;
};

/**
 * A design waiting for an admin: the AI flagged it, the AI was off or unavailable, or an admin
 * rejected a design of this owner before.
 */
export type PendingDesign = PixelDesign & {
  id: number;
  /** Why the AI flagged it, or null when it didn't. */
  ai_flag_reason: string | null;
  needs_admin_review: boolean;
  updated_at: string;
};

export type PendingCoinDesign = PendingDesign & {
  room: RoomReference;
};

export type PendingFrame = PendingDesign & {
  user: UserSummary;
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

/** Profile frames waiting for review, oldest first. */
export function fetchPendingFrames(page: number): Promise<Page<PendingFrame>> {
  return apiRequest<Page<PendingFrame>>(`/api/admin/frames/pending?${pageQuery(page, LONG_PAGE_SIZE)}`);
}

const REVIEW_PATHS: Record<DesignKind, string> = {
  coin: "/api/admin/coin-designs",
  frame: "/api/admin/frames",
};

/**
 * Everyone sees this design from now on. `seenPixels` is the one the admin looked at: the owner
 * may have saved another since. Errors: `design_changed`, `design_already_reviewed`.
 */
export async function approveDesign(
  kind: DesignKind,
  designId: number,
  seenPixels: PixelDesign["pixels"],
): Promise<void> {
  await apiRequest(`${REVIEW_PATHS[kind]}/${designId}/approve`, {
    method: "POST",
    body: { pixels: seenPixels },
  });
}

/**
 * Reject the design the admin looked at, waiting or shown. A shown one goes away, and the owner's
 * new designs wait for an admin from now on. Errors: `design_already_reviewed`.
 */
export async function rejectDesign(
  kind: DesignKind,
  designId: number,
  seenPixels: PixelDesign["pixels"],
): Promise<void> {
  await apiRequest(`${REVIEW_PATHS[kind]}/${designId}/reject`, {
    method: "POST",
    body: { pixels: seenPixels },
  });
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

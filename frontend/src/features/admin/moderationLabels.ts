import type { CoinDesignStatus, FlaggedContentKind, ReviewStatus } from "../../api/adminModeration";
import type { ReportReason } from "../../api/reports";

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  inappropriate: "Inappropriate",
  hateful: "Hateful",
  sexual: "Sexual",
  other: "Something else",
};

export const COIN_STATUS_LABELS: Record<CoinDesignStatus, string> = {
  approved: "Coin approved, shown in the room",
  pending_review: "Coin waiting for review",
  rejected: "Coin rejected, the room shows the default coin",
};

export const FLAGGED_KIND_LABELS: Record<FlaggedContentKind, string> = {
  username: "Username",
  room_name: "Room name",
  prediction: "Prediction",
};

/** "reviewed" means an admin handled it; "dismissed" means nothing was wrong. */
export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  open: "Open",
  reviewed: "Handled",
  dismissed: "Dismissed",
};

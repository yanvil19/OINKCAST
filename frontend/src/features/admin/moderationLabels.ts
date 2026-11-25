import type { DesignState, FlaggedContentKind, ReportTarget, ReviewStatus } from "../../api/adminModeration";
import type { ReportReason } from "../../api/reports";
import type { DesignKind } from "../../components/defaultDesigns";

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  inappropriate: "Inappropriate",
  hateful: "Hateful",
  sexual: "Sexual",
  other: "Something else",
};

/** What kind of design a report is about. */
export const DESIGN_KIND_BY_TARGET: Record<ReportTarget, DesignKind> = {
  coin_design: "coin",
  profile_frame: "frame",
};

/** What the moderation pages say about one kind of design. */
type DesignReviewTexts = {
  name: string;
  states: Record<DesignState, string>;
  /** Under the design everyone sees now, next to the reported one. */
  shownNowCaption: string;
  rejectShownNowLabel: string;
  noCopy: string;
  /** Why a design waits although the AI didn't flag it. */
  rejectedBefore: string;
  /** After rejecting a design that only waited for review. */
  keepsOldDesign: string;
  /** After rejecting the design everyone saw. */
  showsDefaultNow: string;
  newOnesWait: string;
};

export const DESIGN_REVIEW_TEXTS: Record<DesignKind, DesignReviewTexts> = {
  coin: {
    name: "coin",
    states: {
      shown: "The room shows this coin.",
      waiting: "This coin is waiting for review.",
      rejected: "This coin is rejected.",
      replaced: "The owner replaced this coin.",
    },
    shownNowCaption: "In the room now",
    rejectShownNowLabel: "Reject coin in the room now",
    noCopy: "This report has no copy of the coin.",
    rejectedBefore:
      "An admin rejected a coin of this room before, so its new coins always wait for an admin.",
    keepsOldDesign: "The room keeps the coin it had.",
    showsDefaultNow:
      "Coin rejected. The room shows the default coin now, and its new coins wait for an admin.",
    newOnesWait: "Coin rejected. The room's new coins wait for an admin.",
  },
  frame: {
    name: "frame",
    states: {
      shown: "Players see this frame.",
      waiting: "This frame is waiting for review.",
      rejected: "This frame is rejected.",
      replaced: "The player replaced this frame.",
    },
    shownNowCaption: "Their frame now",
    rejectShownNowLabel: "Reject their frame now",
    noCopy: "The account is deleted, so its frame is gone.",
    rejectedBefore:
      "An admin rejected a frame of this player before, so their new frames always wait for an admin.",
    keepsOldDesign: "They keep the frame they had.",
    showsDefaultNow:
      "Frame rejected. The player has the default frame now, and their new frames wait for an admin.",
    newOnesWait: "Frame rejected. The player's new frames wait for an admin.",
  },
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

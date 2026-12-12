import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { approveDesign, rejectDesign, type PendingDesign } from "../../api/adminModeration";
import { describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import type { DesignKind } from "../../components/defaultDesigns";
import { formatDateTime } from "../../components/formatDate";
import { Notice } from "../../components/Notice";
import { DESIGN_REVIEW_TEXTS } from "./moderationLabels";
import { MODERATION_QUERY_KEY } from "./moderationQueries";
import { ReviewDesign } from "./ReviewDesign";

type Props = {
  kind: DesignKind;
  design: PendingDesign;
  /** Whose design it is: a link to the room or the player. */
  owner: ReactNode;
  /** The name of the room or the player, for the message after the review. */
  ownerName: string;
  /** Says what happened at the top of the page: a reviewed design leaves the queue. */
  onDone: (message: string) => void;
};

/** One coin or frame waiting for review: the drawing, why it waits, and Approve or Reject. */
export function DesignReviewCard({ kind, design, owner, ownerName, onDone }: Props) {
  const queryClient = useQueryClient();
  const texts = DESIGN_REVIEW_TEXTS[kind];

  const review = useMutation({
    mutationFn: (shouldApprove: boolean) => {
      if (shouldApprove) {
        return approveDesign(kind, design.id, design.pixels);
      }
      return rejectDesign(kind, design.id, design.pixels);
    },
    onSuccess: async (_result, shouldApprove) => {
      await queryClient.invalidateQueries({ queryKey: MODERATION_QUERY_KEY });
      if (shouldApprove) {
        onDone(`${ownerName}'s ${texts.name} is approved.`);
        return;
      }
      onDone(`${ownerName}'s ${texts.name} is rejected. ${texts.keepsOldDesign}`);
    },
    // When the owner saved another design in the meantime, show that one.
    onError: () => queryClient.invalidateQueries({ queryKey: MODERATION_QUERY_KEY }),
  });

  return (
    <Card className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row">
        <ReviewDesign kind={kind} design={{ size: design.size, pixels: design.pixels }} />
        <div className="min-w-0 space-y-2">
          <p className="text-lg text-ink">{owner}</p>
          <p className="text-ink-soft">{describeWhyWaiting(kind, design)}</p>
          <p className="text-sm text-ink-soft">Saved on {formatDateTime(design.updated_at)}</p>
        </div>
      </div>

      {review.error && <Notice tone="error">{describeApiError(review.error)}</Notice>}

      <div className="flex flex-wrap gap-3">
        <Button variant="success" disabled={review.isPending} onClick={() => review.mutate(true)}>
          Approve
        </Button>
        <Button variant="secondary" disabled={review.isPending} onClick={() => review.mutate(false)}>
          Reject
        </Button>
      </div>
    </Card>
  );
}

function describeWhyWaiting(kind: DesignKind, design: PendingDesign): string {
  const texts = DESIGN_REVIEW_TEXTS[kind];
  if (design.ai_flag_reason !== null && design.ai_flag_reason !== "") {
    return `The AI flagged it: ${design.ai_flag_reason}`;
  }
  if (design.needs_admin_review) {
    return texts.rejectedBefore;
  }
  return `The AI didn't check this ${texts.name} (it was off or unavailable).`;
}

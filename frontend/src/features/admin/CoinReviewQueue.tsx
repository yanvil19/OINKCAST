import { useMutation, useQueryClient } from "@tanstack/react-query";

import { approveCoinDesign, rejectCoinDesign, type PendingCoinDesign } from "../../api/adminModeration";
import { describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { CoinIcon } from "../../components/CoinIcon";
import { formatDateTime } from "../../components/formatDate";
import { Notice } from "../../components/Notice";
import { usePageNumber } from "../../hooks/usePageNumber";
import { MODERATION_QUERY_KEY, usePendingCoinDesigns } from "./moderationQueries";
import { QueueList } from "./QueueList";
import { RoomName } from "./RoomName";

type QueueProps = {
  /** Says what happened at the top of the page: a reviewed coin leaves the queue. */
  onDone: (message: string) => void;
};

/** Coin designs waiting for review, oldest first (FRONTEND.md section 20, "Moderation"). */
export function CoinReviewQueue({ onDone }: QueueProps) {
  const [page, goToPage] = usePageNumber();
  const coinDesigns = usePendingCoinDesigns(page);

  return (
    <QueueList
      list={coinDesigns}
      page={page}
      onPageChange={goToPage}
      label="Coins waiting for review"
      emptyText="No coins are waiting for review."
      renderItem={(coinDesign) => <CoinReviewCard coinDesign={coinDesign} onDone={onDone} />}
    />
  );
}

function CoinReviewCard({ coinDesign, onDone }: { coinDesign: PendingCoinDesign } & QueueProps) {
  const queryClient = useQueryClient();

  const review = useMutation({
    mutationFn: (shouldApprove: boolean) => {
      if (shouldApprove) {
        return approveCoinDesign(coinDesign.id);
      }
      return rejectCoinDesign(coinDesign.id);
    },
    onSuccess: async (_result, shouldApprove) => {
      await queryClient.invalidateQueries({ queryKey: MODERATION_QUERY_KEY });
      if (shouldApprove) {
        onDone(`${coinDesign.room.name}'s coin is approved.`);
        return;
      }
      onDone(`${coinDesign.room.name}'s coin is rejected. The room shows the default coin.`);
    },
  });

  return (
    <Card className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex size-28 shrink-0 items-center justify-center rounded-xl bg-surface">
          <CoinIcon coin={{ size: coinDesign.size, pixels: coinDesign.pixels }} size="large" />
        </div>
        <div className="min-w-0 space-y-2">
          <p className="text-lg text-ink">
            <RoomName room={coinDesign.room} />
          </p>
          <p className="text-ink-soft">{describeWhyWaiting(coinDesign.ai_flag_reason)}</p>
          <p className="text-sm text-ink-soft">Saved on {formatDateTime(coinDesign.updated_at)}</p>
        </div>
      </div>

      {review.error && <Notice tone="error">{describeApiError(review.error)}</Notice>}

      <div className="flex flex-wrap gap-3">
        <Button disabled={review.isPending} onClick={() => review.mutate(true)}>
          Approve
        </Button>
        <Button variant="secondary" disabled={review.isPending} onClick={() => review.mutate(false)}>
          Reject
        </Button>
      </div>
    </Card>
  );
}

/** The AI's reason, or why the AI didn't check it (it was off or unavailable). */
function describeWhyWaiting(aiFlagReason: string | null): string {
  if (aiFlagReason === null || aiFlagReason === "") {
    return "The AI didn't check this coin (it was off or unavailable).";
  }
  return `The AI flagged it: ${aiFlagReason}`;
}

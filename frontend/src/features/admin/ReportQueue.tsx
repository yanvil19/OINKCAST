import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  rejectCoinDesign,
  resolveReport,
  type AdminReport,
  type ReviewOutcome,
  type ReviewStatus,
} from "../../api/adminModeration";
import { describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { CoinIcon } from "../../components/CoinIcon";
import { formatDateTime } from "../../components/formatDate";
import { Notice } from "../../components/Notice";
import { usePageNumber } from "../../hooks/usePageNumber";
import { DeleteRoomAsAdmin } from "./DeleteRoomAsAdmin";
import { COIN_STATUS_LABELS, REPORT_REASON_LABELS } from "./moderationLabels";
import { MODERATION_QUERY_KEY, useReports } from "./moderationQueries";
import { QueueList } from "./QueueList";
import { ReviewStatusFilter } from "./ReviewStatusFilter";
import { RoomName } from "./RoomName";

type QueueProps = {
  /** Says what happened at the top of the page: a handled report leaves the open list. */
  onDone: (message: string) => void;
};

/** Reported coins (FRONTEND.md section 20, "Moderation"). */
export function ReportQueue({ onDone }: QueueProps) {
  const [status, setStatus] = useState<ReviewStatus>("open");
  const [page, goToPage] = usePageNumber(status);
  const reports = useReports(status, page);

  return (
    <div className="space-y-4">
      <ReviewStatusFilter label="Show reports" value={status} onChange={setStatus} />
      <QueueList
        list={reports}
        page={page}
        onPageChange={goToPage}
        label="Reports"
        emptyText="No reports here."
        renderItem={(report) => <ReportCard report={report} onDone={onDone} />}
      />
    </div>
  );
}

function ReportCard({ report, onDone }: { report: AdminReport } & QueueProps) {
  const queryClient = useQueryClient();

  async function refreshQueues(message: string) {
    await queryClient.invalidateQueries({ queryKey: MODERATION_QUERY_KEY });
    onDone(message);
  }

  const resolution = useMutation({
    mutationFn: (outcome: ReviewOutcome) => resolveReport(report.id, outcome),
    onSuccess: () => refreshQueues("Report closed."),
  });
  const coinRejection = useMutation({
    mutationFn: (coinDesignId: number) => rejectCoinDesign(coinDesignId),
    onSuccess: () => refreshQueues("Coin rejected. The room shows the default coin now."),
  });

  const isOpen = report.status === "open";
  const coinDesignId = report.coin_design_id;
  const canRejectCoin = isOpen && coinDesignId !== null && report.coin_status !== "rejected";
  const canDeleteRoom = isOpen && !report.room.is_deleted;
  const actionError = resolution.error ?? coinRejection.error;

  return (
    <Card className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row">
        <ReportedCoin pixels={report.coin_pixels} />
        <div className="min-w-0 space-y-2">
          <p className="mono-label text-ink-faint">Report {report.id}</p>
          <p className="text-lg text-ink">
            <RoomName room={report.room} />
          </p>
          <p className="text-ink">
            <span className="font-medium">{REPORT_REASON_LABELS[report.reason]}</span>
            {report.details !== "" && <span className="text-ink-soft">: {report.details}</span>}
          </p>
          <p className="text-sm text-ink-soft">
            Reported by {report.reporter.username} on {formatDateTime(report.created_at)}
          </p>
          {report.coin_status !== null && (
            <p className="text-sm text-ink-soft">{COIN_STATUS_LABELS[report.coin_status]}</p>
          )}
        </div>
      </div>

      {actionError && <Notice tone="error">{describeApiError(actionError)}</Notice>}

      {isOpen && (
        <div className="flex flex-wrap gap-3">
          {canRejectCoin && (
            <Button disabled={coinRejection.isPending} onClick={() => coinRejection.mutate(coinDesignId)}>
              {coinRejection.isPending ? "Rejecting..." : "Reject coin"}
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={resolution.isPending}
            onClick={() => resolution.mutate("reviewed")}
          >
            Mark handled
          </Button>
          <Button
            variant="secondary"
            disabled={resolution.isPending}
            onClick={() => resolution.mutate("dismissed")}
          >
            Nothing wrong
          </Button>
          {canDeleteRoom && (
            <DeleteRoomAsAdmin
              roomId={report.room.id}
              roomName={report.room.name}
              onDeleted={() => onDone(`${report.room.name} is deleted.`)}
            />
          )}
        </div>
      )}
    </Card>
  );
}

/** The reported coin, drawn from its pixels (always a square grid). */
function ReportedCoin({ pixels }: { pixels: (string | null)[] | null }) {
  if (pixels === null) {
    return null;
  }
  const size = Math.round(Math.sqrt(pixels.length));
  return (
    <div className="flex size-28 shrink-0 items-center justify-center rounded-xl bg-surface">
      <CoinIcon coin={{ size, pixels }} size="large" />
    </div>
  );
}

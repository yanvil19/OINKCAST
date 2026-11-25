import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  rejectDesign,
  resolveReport,
  type AdminReport,
  type ReviewOutcome,
  type ReviewStatus,
} from "../../api/adminModeration";
import { describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { formatDateTime } from "../../components/formatDate";
import { Notice } from "../../components/Notice";
import type { PixelDesign } from "../../components/pixelDesign";
import { TextLink } from "../../components/TextLink";
import { usePageNumber } from "../../hooks/usePageNumber";
import { DeleteRoomAsAdmin } from "./DeleteRoomAsAdmin";
import { DESIGN_KIND_BY_TARGET, DESIGN_REVIEW_TEXTS, REPORT_REASON_LABELS } from "./moderationLabels";
import { MODERATION_QUERY_KEY, useReports } from "./moderationQueries";
import { QueueList } from "./QueueList";
import { ReviewDesign } from "./ReviewDesign";
import { ReviewStatusFilter } from "./ReviewStatusFilter";
import { RoomName } from "./RoomName";

type QueueProps = {
  /** Says what happened at the top of the page: a handled report leaves the open list. */
  onDone: (message: string) => void;
};

/** Reported coins and frames (FRONTEND.md section 20, "Moderation"). */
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

/** Which design to reject, and whether it's the one everyone sees. */
type DesignRejection = {
  designId: number;
  design: PixelDesign;
  isShown: boolean;
};

function ReportCard({ report, onDone }: { report: AdminReport } & QueueProps) {
  const queryClient = useQueryClient();
  const kind = DESIGN_KIND_BY_TARGET[report.target];
  const texts = DESIGN_REVIEW_TEXTS[kind];

  async function refreshQueues(message: string) {
    await queryClient.invalidateQueries({ queryKey: MODERATION_QUERY_KEY });
    onDone(message);
  }

  const resolution = useMutation({
    mutationFn: (outcome: ReviewOutcome) => resolveReport(report.id, outcome),
    onSuccess: () => refreshQueues("Report closed."),
  });
  const rejection = useMutation({
    mutationFn: ({ designId, design }: DesignRejection) => rejectDesign(kind, designId, design.pixels),
    onSuccess: (_result, { isShown }) => refreshQueues(isShown ? texts.showsDefaultNow : texts.newOnesWait),
    // When the design changed in the meantime, show how things are now.
    onError: () => queryClient.invalidateQueries({ queryKey: MODERATION_QUERY_KEY }),
  });

  const isOpen = report.status === "open";
  const isAnotherOneShownNow = report.design_state !== null && report.design_state !== "shown";
  const reportedRejection = rejectionOfReportedDesign(report);
  const shownNowRejection = rejectionOfShownDesign(report);
  // A frame report isn't about the room it was seen in.
  const canDeleteRoom = isOpen && kind === "coin" && !report.room.is_deleted;
  const actionError = resolution.error ?? rejection.error;

  return (
    <Card className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="flex flex-col gap-4 sm:flex-row">
          {report.reported_design !== null && (
            <ReviewDesign kind={kind} design={report.reported_design} caption="Reported" />
          )}
          {isAnotherOneShownNow && (
            <ReviewDesign kind={kind} design={report.current_design} caption={texts.shownNowCaption} />
          )}
        </div>
        <div className="min-w-0 space-y-2">
          <p className="mono-label text-ink-faint">
            Report {report.id} · {texts.name}
          </p>
          <ReportSubject report={report} />
          <p className="text-ink">
            <span className="font-medium">{REPORT_REASON_LABELS[report.reason]}</span>
            {report.details !== "" && <span className="text-ink-soft">: {report.details}</span>}
          </p>
          <p className="text-sm text-ink-soft">
            Reported by {report.reporter.username} on {formatDateTime(report.created_at)}
          </p>
          {report.reported_design === null && <p className="text-sm text-ink-soft">{texts.noCopy}</p>}
          {report.design_state !== null && (
            <p className="text-sm text-ink-soft">{texts.states[report.design_state]}</p>
          )}
          {report.needs_admin_review && <p className="text-sm text-ink-soft">{texts.rejectedBefore}</p>}
        </div>
      </div>

      {actionError && <Notice tone="error">{describeApiError(actionError)}</Notice>}

      {isOpen && (
        <div className="flex flex-wrap gap-3">
          {reportedRejection !== null && (
            <Button disabled={rejection.isPending} onClick={() => rejection.mutate(reportedRejection)}>
              Reject reported {texts.name}
            </Button>
          )}
          {shownNowRejection !== null && (
            <Button
              variant="secondary"
              disabled={rejection.isPending}
              onClick={() => rejection.mutate(shownNowRejection)}
            >
              {texts.rejectShownNowLabel}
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

/** The room with the reported coin, or the player with the reported frame and where it was seen. */
function ReportSubject({ report }: { report: AdminReport }) {
  if (report.reported_user === null) {
    return (
      <p className="text-lg text-ink">
        <RoomName room={report.room} />
      </p>
    );
  }
  return (
    <>
      <p className="text-lg text-ink">
        <TextLink to={`/admin/users/${report.reported_user.id}`}>{report.reported_user.username}</TextLink>
      </p>
      <p className="text-sm text-ink-soft">
        Seen in <RoomName room={report.room} />
      </p>
    </>
  );
}

/** Null when there's nothing left to reject. A replaced design can be rejected so it can't come back. */
function rejectionOfReportedDesign(report: AdminReport): DesignRejection | null {
  const { design_id: designId, reported_design: design } = report;
  if (designId === null || design === null || report.design_state === "rejected") {
    return null;
  }
  const canComeBackWithoutReview = !report.needs_admin_review;
  if (report.design_state === "replaced" && !canComeBackWithoutReview) {
    return null;
  }
  return { designId, design, isShown: report.design_state === "shown" };
}

/** Null when everyone sees the reported design or the default one. */
function rejectionOfShownDesign(report: AdminReport): DesignRejection | null {
  const { design_id: designId, current_design: design } = report;
  if (designId === null || design === null || report.design_state === "shown") {
    return null;
  }
  return { designId, design, isShown: true };
}

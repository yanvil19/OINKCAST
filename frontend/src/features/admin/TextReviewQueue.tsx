import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  resolveFlaggedContent,
  type FlaggedContentItem,
  type ReviewOutcome,
  type ReviewStatus,
} from "../../api/adminModeration";
import { describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { formatDateTime } from "../../components/formatDate";
import { Notice } from "../../components/Notice";
import { TextLink } from "../../components/TextLink";
import { usePageNumber } from "../../hooks/usePageNumber";
import { DeleteRoomAsAdmin } from "./DeleteRoomAsAdmin";
import { FLAGGED_KIND_LABELS } from "./moderationLabels";
import { MODERATION_QUERY_KEY, useFlaggedContent } from "./moderationQueries";
import { PredictionAdminActions } from "./PredictionAdminActions";
import { QueueList } from "./QueueList";
import { ReviewStatusFilter } from "./ReviewStatusFilter";
import { RoomName } from "./RoomName";

type QueueProps = {
  /** Says what happened at the top of the page: closed text leaves the open list. */
  onDone: (message: string) => void;
};

/**
 * Public text saved while the AI was unavailable (FRONTEND.md section 20, "Moderation"): close it
 * as fine or handled, or act on it here (prediction, room) or on the user's page (username).
 */
export function TextReviewQueue({ onDone }: QueueProps) {
  const [status, setStatus] = useState<ReviewStatus>("open");
  const [page, goToPage] = usePageNumber(status);
  const flaggedContent = useFlaggedContent(status, page);

  return (
    <div className="space-y-4">
      <ReviewStatusFilter label="Show text" value={status} onChange={setStatus} />
      <QueueList
        list={flaggedContent}
        page={page}
        onPageChange={goToPage}
        label="Text waiting for review"
        emptyText="No text here."
        renderItem={(item) => <TextReviewCard item={item} onDone={onDone} />}
      />
    </div>
  );
}

function TextReviewCard({ item, onDone }: { item: FlaggedContentItem } & QueueProps) {
  const queryClient = useQueryClient();

  const resolution = useMutation({
    mutationFn: (outcome: ReviewOutcome) => resolveFlaggedContent(item.id, outcome),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: MODERATION_QUERY_KEY });
      onDone("Text review closed.");
    },
  });

  const isOpen = item.status === "open";

  return (
    <Card className="space-y-4">
      <div className="space-y-2">
        <p className="mono-label text-ink-faint">{FLAGGED_KIND_LABELS[item.kind]}</p>
        <blockquote className="rounded-lg bg-surface px-4 py-3 break-words text-ink">{item.text}</blockquote>
        <p className="text-sm text-ink-soft">
          By <TextLink to={`/admin/users/${item.author.id}`}>{item.author.username}</TextLink> on{" "}
          {formatDateTime(item.created_at)}
        </p>
        {item.room !== null && (
          <p className="text-sm text-ink-soft">
            Room: <RoomName room={item.room} />
          </p>
        )}
      </div>

      {resolution.error && <Notice tone="error">{describeApiError(resolution.error)}</Notice>}

      {isOpen && (
        <div className="flex flex-wrap gap-3">
          <Button disabled={resolution.isPending} onClick={() => resolution.mutate("dismissed")}>
            Looks fine
          </Button>
          <Button
            variant="secondary"
            disabled={resolution.isPending}
            onClick={() => resolution.mutate("reviewed")}
          >
            Mark handled
          </Button>
          <TextFixAction item={item} onDone={onDone} />
        </div>
      )}
    </Card>
  );
}

/** Where to fix the text: the prediction or room here, or the username on the user's page. */
function TextFixAction({ item, onDone }: { item: FlaggedContentItem } & QueueProps) {
  if (item.kind === "prediction" && item.prediction_id !== null) {
    return <PredictionAdminActions predictionId={item.prediction_id} isOpen={null} onDone={onDone} />;
  }
  if (item.kind === "room_name" && item.room !== null && !item.room.is_deleted) {
    const roomName = item.room.name;
    return (
      <DeleteRoomAsAdmin
        roomId={item.room.id}
        roomName={roomName}
        onDeleted={() => onDone(`${roomName} is deleted.`)}
      />
    );
  }
  if (item.kind === "username") {
    return (
      <TextLink to={`/admin/users/${item.author.id}`} className="self-center">
        Reset username on their page
      </TextLink>
    );
  }
  return null;
}

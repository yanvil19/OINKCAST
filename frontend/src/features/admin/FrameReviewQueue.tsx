import { TextLink } from "../../components/TextLink";
import { usePageNumber } from "../../hooks/usePageNumber";
import { DesignReviewCard } from "./DesignReviewCard";
import { usePendingFrames } from "./moderationQueries";
import { QueueList } from "./QueueList";

type Props = {
  /** Says what happened at the top of the page: a reviewed frame leaves the queue. */
  onDone: (message: string) => void;
};

/** Profile frames waiting for review, oldest first (FRONTEND.md section 20, "Moderation"). */
export function FrameReviewQueue({ onDone }: Props) {
  const [page, goToPage] = usePageNumber();
  const frames = usePendingFrames(page);

  return (
    <QueueList
      list={frames}
      page={page}
      onPageChange={goToPage}
      label="Frames waiting for review"
      emptyText="No frames are waiting for review."
      renderItem={(frame) => (
        <DesignReviewCard
          kind="frame"
          design={frame}
          owner={<TextLink to={`/admin/users/${frame.user.id}`}>{frame.user.username}</TextLink>}
          ownerName={frame.user.username}
          onDone={onDone}
        />
      )}
    />
  );
}

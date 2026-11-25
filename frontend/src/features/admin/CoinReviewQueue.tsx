import { usePageNumber } from "../../hooks/usePageNumber";
import { DesignReviewCard } from "./DesignReviewCard";
import { usePendingCoinDesigns } from "./moderationQueries";
import { QueueList } from "./QueueList";
import { RoomName } from "./RoomName";

type Props = {
  /** Says what happened at the top of the page: a reviewed coin leaves the queue. */
  onDone: (message: string) => void;
};

/** Coin designs waiting for review, oldest first (FRONTEND.md section 20, "Moderation"). */
export function CoinReviewQueue({ onDone }: Props) {
  const [page, goToPage] = usePageNumber();
  const coinDesigns = usePendingCoinDesigns(page);

  return (
    <QueueList
      list={coinDesigns}
      page={page}
      onPageChange={goToPage}
      label="Coins waiting for review"
      emptyText="No coins are waiting for review."
      renderItem={(coinDesign) => (
        <DesignReviewCard
          kind="coin"
          design={coinDesign}
          owner={<RoomName room={coinDesign.room} />}
          ownerName={coinDesign.room.name}
          onDone={onDone}
        />
      )}
    />
  );
}

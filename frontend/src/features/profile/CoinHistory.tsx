import { describeApiError } from "../../api/client";
import type { CoinHistoryEntry } from "../../api/piggyBank";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { COIN_CHANGE_REASON_LABELS, formatCoinChange } from "../../components/coinChange";
import { formatDateTime } from "../../components/formatDate";
import { Notice } from "../../components/Notice";
import { TextLink } from "../../components/TextLink";
import { useCoinHistory } from "./useCoinHistory";

/** Every coin that went in or out of the piggy bank, newest first (FRONTEND.md section 3, `/profile`). */
export function CoinHistory() {
  const history = useCoinHistory();

  if (history.isPending) {
    return <p className="text-ink-soft">Loading your coin history...</p>;
  }

  if (history.isError) {
    return (
      <div className="space-y-4">
        <Notice tone="error">{describeApiError(history.error)}</Notice>
        <Button onClick={() => void history.refetch()}>Try again</Button>
      </div>
    );
  }

  const entries = history.data.pages.flatMap((page) => page.items);
  if (entries.length === 0) {
    return <p className="text-ink-soft">No coins have moved yet.</p>;
  }

  return (
    <Card className="space-y-4">
      <ul aria-label="Coin history" className="divide-y divide-line">
        {entries.map((entry) => (
          <CoinHistoryLine key={entry.id} entry={entry} />
        ))}
      </ul>

      {history.hasNextPage && (
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => void history.fetchNextPage()}
          disabled={history.isFetchingNextPage}
        >
          {history.isFetchingNextPage ? "Loading..." : "Show more"}
        </Button>
      )}
    </Card>
  );
}

function CoinHistoryLine({ entry }: { entry: CoinHistoryEntry }) {
  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0 space-y-1">
        <p className="font-medium text-ink">{COIN_CHANGE_REASON_LABELS[entry.reason]}</p>
        {entry.prediction && (
          <p className="text-sm break-words text-ink-soft">
            {entry.prediction.question}{" "}
            <span className="text-ink-faint">
              {/* A deleted room, or a private one the player left, opens the room page's "not found". */}
              in <TextLink to={`/rooms/${entry.prediction.room_id}`}>{entry.prediction.room_name}</TextLink>
            </span>
          </p>
        )}
        <p className="mono-label text-ink-faint">{formatDateTime(entry.created_at)}</p>
      </div>

      <div className="shrink-0 space-y-1 text-right">
        <p className="font-pixel text-lg text-ink">{formatCoinChange(entry.amount)}</p>
        <p className="mono-label text-ink-faint">Balance {entry.balance_after.toLocaleString("en")}</p>
      </div>
    </li>
  );
}

import { describeApiError } from "../../api/client";
import type { CoinChangeReason, CoinHistoryEntry } from "../../api/piggyBank";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { formatDateTime } from "../../components/formatDate";
import { Notice } from "../../components/Notice";
import { useCoinHistory } from "./useCoinHistory";

// Prediction words only (PROJECT-PROTECTION.md section 3).
const REASON_LABELS: Record<CoinChangeReason, string> = {
  welcome: "Welcome coins",
  daily_gift: "Daily gift",
  pick: "Pick",
  reward: "Reward",
  refund: "Coins back",
  admin_adjust: "Fix by Oinkcast",
};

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
        <p className="font-medium text-ink">{REASON_LABELS[entry.reason]}</p>
        {entry.prediction && (
          <p className="text-sm break-words text-ink-soft">
            {entry.prediction.question}{" "}
            <span className="text-ink-faint">in {entry.prediction.room_name}</span>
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

/** "+50" or "-20": the sign says which way the coins went, not only a color (STYLES.md section 12). */
function formatCoinChange(amount: number): string {
  const amountText = Math.abs(amount).toLocaleString("en");
  if (amount >= 0) {
    return `+${amountText}`;
  }
  return `-${amountText}`;
}

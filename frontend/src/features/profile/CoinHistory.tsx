import type { CoinHistoryEntry } from "../../api/piggyBank";
import { Card } from "../../components/Card";
import { COIN_CHANGE_REASON_LABELS, formatCoinChange } from "../../components/coinChange";
import { formatDateTime } from "../../components/formatDate";
import { PagedList } from "../../components/PagedList";
import { TextLink } from "../../components/TextLink";
import { usePageInAddress } from "../../hooks/usePageInAddress";
import { useCoinHistory } from "./useCoinHistory";

/** Every coin that went in or out of the piggy bank, newest first (FRONTEND.md section 3, `/profile`). */
export function CoinHistory() {
  const [page, goToPage] = usePageInAddress();
  const history = useCoinHistory(page);

  return (
    <PagedList
      list={history}
      page={page}
      onPageChange={goToPage}
      label="Coin history"
      loadingText="Loading your coin history..."
      empty={<p className="text-ink-soft">No coins have moved yet.</p>}
    >
      {(historyPage) => (
        <Card>
          <ul aria-label="Coin history" className="divide-y divide-line">
            {historyPage.items.map((entry) => (
              <CoinHistoryLine key={entry.id} entry={entry} />
            ))}
          </ul>
        </Card>
      )}
    </PagedList>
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

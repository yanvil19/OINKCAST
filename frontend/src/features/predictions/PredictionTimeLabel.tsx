import type { Prediction } from "../../api/predictions";
import { Badge } from "../../components/Badge";
import { formatDate } from "../../components/formatDate";
import { formatTimeLeft } from "../../components/formatTimeLeft";
import { ClockIcon, LockIcon } from "../../components/Icons";

// Under 5 minutes left, the countdown turns Peach: "picks close soon" (STYLES.md section 2).
const CLOSING_SOON_MILLISECONDS = 5 * 60 * 1000;

type Props = {
  prediction: Prediction;
  serverNow: number;
  isLocked: boolean;
};

/** The line above the question: "Locks in 5m 12s", "Locked", or when it ended. */
export function PredictionTimeLabel({ prediction, serverNow, isLocked }: Props) {
  if (prediction.status === "resolved" && prediction.resolved_at !== null) {
    return <p className="mono-label text-ink-faint">Result on {formatDate(prediction.resolved_at)}</p>;
  }
  if (prediction.status === "cancelled" && prediction.cancelled_at !== null) {
    return <p className="mono-label text-ink-faint">Cancelled on {formatDate(prediction.cancelled_at)}</p>;
  }

  if (isLocked) {
    return (
      <Badge look="outline">
        <LockIcon />
        Locked
      </Badge>
    );
  }

  const millisecondsLeft = Date.parse(prediction.locks_at) - serverNow;
  const countdown = (
    <>
      <ClockIcon />
      Locks in {formatTimeLeft(millisecondsLeft)}
    </>
  );

  if (millisecondsLeft < CLOSING_SOON_MILLISECONDS) {
    return (
      <p className="inline-flex items-center gap-1 rounded-full bg-peach px-3 py-1 mono-label text-on-pastel">
        {countdown}
      </p>
    );
  }
  return <p className="inline-flex items-center gap-1 mono-label text-ink-faint">{countdown}</p>;
}

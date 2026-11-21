import { Card } from "../../components/Card";

/** Which pastel strip a card gets (STYLES.md section 17). */
export type MetricKind = "users" | "activity" | "coins" | "attention" | "limit" | "limit-nearly-reached";

const STRIP_CLASSES: Record<MetricKind, string> = {
  users: "bg-sky",
  activity: "bg-mint",
  coins: "bg-lemon",
  attention: "bg-peach",
  limit: "bg-fog",
  "limit-nearly-reached": "bg-rose",
};

const NUMBER_FORMAT = new Intl.NumberFormat("en");

type Props = {
  label: string;
  value: number;
  kind: MetricKind;
  /** Shown after the number, like "/ 300" for the email limit. */
  outOf?: number;
};

/**
 * One admin number card: a pastel strip by kind, a mono label and a big pixel number
 * (STYLES.md section 17). Goes inside a <dl>.
 */
export function MetricCard({ label, value, kind, outOf }: Props) {
  return (
    <Card className="flex flex-col gap-3">
      <dt className="space-y-3">
        <span aria-hidden="true" className={`block h-1.5 w-10 rounded-full ${STRIP_CLASSES[kind]}`} />
        <span className="block mono-label text-ink-faint">{label}</span>
      </dt>
      {/* mt-auto keeps the numbers in one row level when a label wraps. */}
      <dd className="mt-auto font-pixel text-3xl text-ink">
        {NUMBER_FORMAT.format(value)}
        {outOf !== undefined && (
          <span className="text-xl text-ink-soft"> / {NUMBER_FORMAT.format(outOf)}</span>
        )}
      </dd>
    </Card>
  );
}

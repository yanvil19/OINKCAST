import { useQuery } from "@tanstack/react-query";
import { useId, type ReactNode } from "react";

import { fetchMetricsOverview, type MetricsOverview as Metrics } from "../../api/adminMetrics";
import { describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { formatDateTime } from "../../components/formatDate";
import { Notice } from "../../components/Notice";
import { TextLink } from "../../components/TextLink";
import { MetricCard, type MetricKind } from "./MetricCard";

const METRICS_OVERVIEW_QUERY_KEY = ["admin-metrics-overview"];

// The email strip turns Rose above 80% of the daily limit (STYLES.md section 17).
const NEARLY_REACHED_PERCENT = 80;

/** The number cards on the admin home (FRONTEND.md section 20, "Overview"). */
export function MetricsOverview() {
  const metrics = useQuery({ queryKey: METRICS_OVERVIEW_QUERY_KEY, queryFn: fetchMetricsOverview });

  if (metrics.isPending) {
    return <p className="text-ink-soft">Loading numbers...</p>;
  }

  if (metrics.isError) {
    return (
      <div className="space-y-4">
        <Notice tone="error">{describeApiError(metrics.error)}</Notice>
        <Button onClick={() => void metrics.refetch()}>Try again</Button>
      </div>
    );
  }

  return <MetricGroups metrics={metrics.data} />;
}

function MetricGroups({ metrics }: { metrics: Metrics }) {
  const emailKind = pickEmailKind(metrics.emails.sent_last_24_hours, metrics.emails.daily_limit);

  return (
    <div className="space-y-8">
      <p className="text-sm text-ink-soft">
        Counted at {formatDateTime(metrics.calculated_at)}. The numbers refresh every 5 minutes.
      </p>

      <MetricGroup
        title="Needs attention"
        action={<TextLink to="/admin/moderation">Go to moderation</TextLink>}
      >
        <MetricCard kind="attention" label="Open reports" value={metrics.needs_attention.open_reports} />
        <MetricCard
          kind="attention"
          label="Coins waiting for review"
          value={metrics.needs_attention.pending_coin_designs}
        />
        <MetricCard
          kind="attention"
          label="Frames waiting for review"
          value={metrics.needs_attention.pending_frames}
        />
        <MetricCard
          kind="attention"
          label="Text waiting for review"
          value={metrics.needs_attention.open_flagged_content}
        />
      </MetricGroup>

      <MetricGroup title="Players">
        <MetricCard kind="users" label="All players" value={metrics.users.total} />
        <MetricCard kind="users" label="New today" value={metrics.users.new_today} />
        <MetricCard kind="users" label="Active today" value={metrics.users.active_today} />
        <MetricCard kind="users" label="Active in 7 days" value={metrics.users.active_last_7_days} />
        <MetricCard kind="users" label="Banned" value={metrics.users.banned} />
      </MetricGroup>

      <MetricGroup title="Rooms and predictions">
        <MetricCard kind="activity" label="Rooms" value={metrics.rooms.total} />
        <MetricCard kind="activity" label="Public rooms" value={metrics.rooms.public} />
        <MetricCard kind="activity" label="Rooms made today" value={metrics.rooms.created_today} />
        <MetricCard kind="activity" label="Open predictions" value={metrics.predictions.open} />
        <MetricCard
          kind="activity"
          label="Predictions made today"
          value={metrics.predictions.created_today}
        />
        <MetricCard kind="activity" label="Results given today" value={metrics.predictions.resolved_today} />
        <MetricCard kind="activity" label="Picks today" value={metrics.predictions.picks_today} />
      </MetricGroup>

      <MetricGroup title="Coins">
        <MetricCard kind="coins" label="Coins in piggy banks" value={metrics.coins.in_circulation} />
        <MetricCard kind="coins" label="Coins picked today" value={metrics.coins.picked_today} />
        <MetricCard kind="coins" label="Gifts collected today" value={metrics.coins.gifts_collected_today} />
      </MetricGroup>

      <MetricGroup title="Limits">
        <MetricCard
          kind={emailKind}
          label="Emails sent in 24 hours"
          value={metrics.emails.sent_last_24_hours}
          outOf={metrics.emails.daily_limit}
        />
        <MetricCard kind="limit" label="Emails failed" value={metrics.emails.failed_last_24_hours} />
        <MetricCard
          kind="limit"
          label="Emails skipped (limit)"
          value={metrics.emails.skipped_last_24_hours}
        />
        <MetricCard kind="limit" label="AI helps today" value={metrics.ai.prediction_helper_today} />
        <MetricCard kind="limit" label="AI coin checks today" value={metrics.ai.coin_checks_today} />
        <MetricCard kind="limit" label="AI frame checks today" value={metrics.ai.frame_checks_today} />
        <MetricCard kind="limit" label="AI text checks today" value={metrics.ai.text_checks_today} />
      </MetricGroup>
    </div>
  );
}

type MetricGroupProps = {
  title: string;
  /** A link next to the heading, like "Go to moderation". */
  action?: ReactNode;
  children: ReactNode;
};

function MetricGroup({ title, action, children }: MetricGroupProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id={headingId} className="text-xl">
          {title}
        </h2>
        {action}
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{children}</dl>
    </section>
  );
}

/** Rose once more than 80% of today's emails are used, so the admin notices before it runs out. */
function pickEmailKind(sentEmails: number, dailyLimit: number): MetricKind {
  // Multiply before comparing, so there's no rounding.
  const isNearlyReached = sentEmails * 100 > dailyLimit * NEARLY_REACHED_PERCENT;
  if (isNearlyReached) {
    return "limit-nearly-reached";
  }
  return "limit";
}

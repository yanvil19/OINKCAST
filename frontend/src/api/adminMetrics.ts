/**
 * The admin dashboard's number cards (BACKEND.md section 4, "Oinkcast Admin"). Field names match
 * the server's JSON. The server keeps them for 5 minutes, so they can be a little behind.
 */
import { apiRequest } from "./client";

export type MetricsOverview = {
  users: {
    total: number;
    new_today: number;
    active_today: number;
    active_last_7_days: number;
    banned: number;
  };
  rooms: {
    total: number;
    public: number;
    created_today: number;
  };
  predictions: {
    open: number;
    created_today: number;
    resolved_today: number;
    picks_today: number;
  };
  coins: {
    in_circulation: number;
    picked_today: number;
    gifts_collected_today: number;
  };
  ai: {
    prediction_helper_today: number;
    coin_checks_today: number;
    frame_checks_today: number;
    text_checks_today: number;
  };
  emails: {
    sent_last_24_hours: number;
    failed_last_24_hours: number;
    /** Not sent because the daily email limit was reached. */
    skipped_last_24_hours: number;
    daily_limit: number;
  };
  needs_attention: {
    open_reports: number;
    pending_coin_designs: number;
    pending_frames: number;
    open_flagged_content: number;
  };
  calculated_at: string;
};

export function fetchMetricsOverview(): Promise<MetricsOverview> {
  return apiRequest<MetricsOverview>("/api/admin/metrics/overview");
}

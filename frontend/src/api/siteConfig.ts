import { apiRequest } from "./client";

// Field names match the server's JSON (BACKEND.md section 4, "Site").

/** Public settings everyone can read, logged in or not. */
export type SiteConfig = {
  registration_open: boolean;
  maintenance_mode: boolean;
  maintenance_message: string;
  minimum_age: number;
  terms_version: string;
  ai_features_enabled: boolean;
  /** Google and Discord, but only the ones the server has keys for. */
  login_providers: string[];
  support_email: string;
  limits: SiteLimits;
  server_time: string;
};

/** The limits forms need, set by the Super Admin in the system settings. */
export type SiteLimits = {
  prediction_timer_min_seconds: number;
  prediction_timer_max_seconds: number;
  max_owned_rooms: number;
  free_room_member_limit: number;
  max_coins_per_pick: number;
  new_account_max_coins_per_pick: number;
  new_account_days: number;
  daily_gift_coins: number;
  welcome_coins: number;
  ai_helper_daily_limit: number;
};

export function fetchSiteConfig(): Promise<SiteConfig> {
  return apiRequest<SiteConfig>("/api/config");
}

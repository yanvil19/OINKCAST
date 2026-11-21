/**
 * The system settings in the admin dashboard (BACKEND.md section 4, "Oinkcast Admin"). Every
 * admin can read them; only the Super Admin can change them (SECURITY.md section 4).
 */
import { apiRequest } from "./client";

// Field names match the server's JSON.

export type NumberSettingName =
  | "daily_gift_coins"
  | "welcome_coins"
  | "max_coins_per_pick"
  | "new_account_days"
  | "new_account_max_coins_per_pick"
  | "max_owned_rooms"
  | "free_room_member_limit"
  | "prediction_timer_min_seconds"
  | "prediction_timer_max_seconds"
  | "overdue_refund_days"
  | "ai_helper_daily_limit"
  | "minimum_age";

export type SwitchSettingName = "ai_features_enabled" | "registration_open" | "maintenance_mode";

export type TextSettingName = "maintenance_message";

export type SettingName = NumberSettingName | SwitchSettingName | TextSettingName;

export type SystemSettingValues = Record<NumberSettingName, number> &
  Record<SwitchSettingName, boolean> &
  Record<TextSettingName, string>;

/** Only the settings that change. */
export type SettingChanges = Partial<SystemSettingValues>;

/** Who changed the settings last. Never an email (BACKEND.md section 4). */
export type SettingsEditor = {
  id: number;
  username: string;
  avatar_url: string | null;
};

/** GET /api/admin/settings */
export type AdminSettings = {
  values: SystemSettingValues;
  /** [lowest, highest] for every number setting. */
  ranges: Record<NumberSettingName, [number, number]>;
  maintenance_message_max_length: number;
  updated_at: string;
  /** null until someone changes a setting for the first time. */
  updated_by: SettingsEditor | null;
};

export function fetchAdminSettings(): Promise<AdminSettings> {
  return apiRequest<AdminSettings>("/api/admin/settings");
}

/**
 * Save changed settings (Super Admin only). Throws an `ApiError`:
 * - `reauthentication_required` when the last login or "confirm it's you" was over 5 minutes ago
 * - `invalid_setting` when a value isn't allowed, e.g. the longest timer isn't longer than the shortest
 */
export function saveAdminSettings(changes: SettingChanges): Promise<AdminSettings> {
  return apiRequest<AdminSettings>("/api/admin/settings", { method: "PATCH", body: changes });
}

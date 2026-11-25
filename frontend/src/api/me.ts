import type { PixelDesign } from "../components/pixelDesign";
import { ApiError, apiRequest } from "./client";
import type { OwnDesign } from "./designs";

// Field names match the server's JSON (BACKEND.md section 4, "Accounts").

/** The logged-in player, as GET /api/me describes them. */
export type Me = {
  id: number;
  username: string;
  email: string;
  avatar_url: string | null;
  /** An ISO code like "PH", or "" when the player doesn't share a country. */
  country: string;
  /** The frame other players see: my last approved one, or null for the default frame. */
  frame: PixelDesign | null;
  /** My newest frame, with its review status. */
  my_frame_design: OwnDesign | null;
  onboarding: OnboardingStatus;
  balance: number;
  gift_ready: boolean;
  next_gift_at: string | null;
  daily_gift_coins: number;
  is_admin: boolean;
  is_super_admin: boolean;
  has_two_factor: boolean;
  /** An admin who logged in with 2FA this session, so the admin dashboard works. */
  admin_session_ready: boolean;
  /** Google and Discord accounts have no password until they set one. */
  has_password: boolean;
  login_providers: string[];
  username_change_available_at: string | null;
  ai_helper_uses_left: number;
  max_coins_per_pick: number;
  is_new_account: boolean;
  joined_at: string;
  server_time: string;
};

/** What the welcome step still needs from this player. */
export type OnboardingStatus = {
  needs_onboarding: boolean;
  needs_username: boolean;
  needs_age_confirmation: boolean;
  needs_terms: boolean;
  minimum_age: number;
  terms_version: string;
};

/** The logged-in player, or null when nobody is logged in. */
export async function fetchMe(): Promise<Me | null> {
  try {
    return await apiRequest<Me>("/api/me");
  } catch (error) {
    if (error instanceof ApiError && error.code === "not_logged_in") {
      return null;
    }
    throw error;
  }
}

/**
 * Tell the server this player has Oinkcast open, so the landing page counts them as online
 * (POST /api/me/presence). Sent every 45 seconds by PresenceHeartbeat.
 */
export async function sayIAmOnline(): Promise<true> {
  await apiRequest<{ ok: boolean }>("/api/me/presence", { method: "POST" });
  // A query must give something back, and the answer itself doesn't matter.
  return true;
}

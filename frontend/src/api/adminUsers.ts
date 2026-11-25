/**
 * Users in the admin dashboard (BACKEND.md section 4, "Oinkcast Admin"). Field names match the
 * server's JSON. Admins can't act on themselves, other admins or the Super Admin: the server
 * answers `cannot_act_on_admin`.
 */
import type { PixelDesign } from "../components/pixelDesign";
import { apiRequest } from "./client";
import { LONG_PAGE_SIZE, pageQuery, type Page } from "./pagination";
import type { CoinChangeReason } from "./piggyBank";
import type { UserSummary } from "./rooms";

export type UserFilter = "banned" | "unverified" | "new" | "deleted";

/** A room in admin lists. Deleted rooms stay listed so the history makes sense. */
export type RoomReference = {
  id: number;
  name: string;
  visibility: "private" | "public";
  is_deleted: boolean;
};

/** One admin action (GET /api/admin/audit-log, and the newest ones on a user's page). */
export type AuditLogEntry = {
  id: number;
  admin: UserSummary;
  /** e.g. "ban_user" or "adjust_coins" (GET /api/admin/audit-log/actions lists them all). */
  action: string;
  target_user: UserSummary | null;
  target_room: RoomReference | null;
  target_prediction_id: number | null;
  /** Extra facts, e.g. the balance before and after a coin adjustment. */
  details: Record<string, unknown>;
  reason: string;
  created_at: string;
};

/** A line in the user list. */
export type AdminUserRow = {
  id: number;
  username: string;
  email: string;
  is_banned: boolean;
  /** True for Oinkcast Admins and the Super Admin. */
  is_admin: boolean;
  is_super_admin: boolean;
  is_deleted: boolean;
  joined_at: string;
  last_active_at: string | null;
  balance: number;
};

/** A coin change as admins see it: also who made an adjustment and why. */
export type AdminLedgerEntry = {
  id: number;
  amount: number;
  reason: CoinChangeReason;
  balance_after: number;
  prediction_id: number | null;
  admin: UserSummary | null;
  note: string;
  created_at: string;
};

/** GET /api/admin/users/{id}: everything the user page shows. */
export type AdminUserDetail = AdminUserRow & {
  avatar_url: string | null;
  frame_id: number | null;
  /** The frame other players see, or null for the default frame. */
  frame: PixelDesign | null;
  email_verified: boolean;
  /** Social logins, e.g. ["google"]. Empty when they only use email and password. */
  login_providers: string[];
  has_two_factor: boolean;
  banned_reason: string | null;
  deleted_at: string | null;
  last_gift_at: string | null;
  is_new_account: boolean;
  owned_rooms: RoomReference[];
  room_count: number;
  pick_count: number;
  /** The newest 20 coin changes. */
  recent_ledger: AdminLedgerEntry[];
  /** The newest 20 admin actions on this user. */
  recent_admin_actions: AuditLogEntry[];
};

export type CoinAdjustmentResult = {
  balance_before: number;
  balance_after: number;
};

type UserSearch = {
  search: string;
  filter: UserFilter | null;
};

/** Find users by username, email or id, newest first. Deleted accounts only show with the `deleted` filter. */
export function fetchAdminUsers(page: number, { search, filter }: UserSearch): Promise<Page<AdminUserRow>> {
  const filters: Record<string, string> = {};
  if (search !== "") {
    filters.search = search;
  }
  if (filter !== null) {
    filters.filter = filter;
  }
  return apiRequest<Page<AdminUserRow>>(`/api/admin/users?${pageQuery(page, LONG_PAGE_SIZE, filters)}`);
}

export function fetchAdminUser(userId: number): Promise<AdminUserDetail> {
  return apiRequest<AdminUserDetail>(`/api/admin/users/${userId}`);
}

/** Ban with a reason: their sessions and live connections end right away. */
export function banUser(userId: number, reason: string): Promise<AdminUserDetail> {
  return apiRequest<AdminUserDetail>(`/api/admin/users/${userId}/ban`, { method: "POST", body: { reason } });
}

export function unbanUser(userId: number, reason: string): Promise<AdminUserDetail> {
  return apiRequest<AdminUserDetail>(`/api/admin/users/${userId}/unban`, {
    method: "POST",
    body: { reason },
  });
}

/**
 * Add coins (positive) or remove them (negative) to fix a mistake, never as a prize. Oinkcast
 * Admins can move up to 10,000 coins (`coin_adjustment_too_big` above that).
 */
export function adjustCoins(userId: number, amount: number, reason: string): Promise<CoinAdjustmentResult> {
  return apiRequest<CoinAdjustmentResult>(`/api/admin/users/${userId}/adjust-coins`, {
    method: "POST",
    body: { amount, reason },
  });
}

/** Errors: `email_already_verified`, `no_email`, `account_deleted`. */
export async function resendVerificationEmail(userId: number): Promise<void> {
  await apiRequest(`/api/admin/users/${userId}/resend-verification`, { method: "POST" });
}

/** Errors: `no_email`, `account_deleted`. */
export async function sendPasswordResetEmail(userId: number): Promise<void> {
  await apiRequest(`/api/admin/users/${userId}/send-password-reset`, { method: "POST" });
}

/** Swap an offensive username for a placeholder. The player can pick a new one right away. */
export function resetUsername(userId: number, reason: string): Promise<AdminUserDetail> {
  return apiRequest<AdminUserDetail>(`/api/admin/users/${userId}/reset-username`, {
    method: "POST",
    body: { reason },
  });
}

/**
 * Delete the account (personal data removed, their rooms deleted with refunds). Needs a login or
 * "confirm it's you" in the last 5 minutes (`reauthentication_required`).
 */
export async function deleteUser(userId: number, reason: string): Promise<void> {
  await apiRequest(`/api/admin/users/${userId}/delete`, { method: "POST", body: { reason } });
}

/**
 * The Oinkcast Admins (BACKEND.md section 4, "Oinkcast Admin"). Only the Super Admin can see
 * the list and add or remove admins (`super_admin_required` for everyone else). Adding and
 * removing need a login or "confirm it's you" in the last 5 minutes (`reauthentication_required`).
 */
import { apiRequest } from "./client";
import { LONG_PAGE_SIZE, pageQuery, type Page } from "./pagination";

export type AdminTeamMember = {
  id: number;
  username: string;
  email: string;
  is_super_admin: boolean;
  /** Admins need 2FA before the admin area opens for them. */
  has_two_factor: boolean;
};

export function fetchAdminTeam(page: number): Promise<Page<AdminTeamMember>> {
  return apiRequest<Page<AdminTeamMember>>(`/api/admin/admins?${pageQuery(page, LONG_PAGE_SIZE)}`);
}

/** Errors: `already_admin`, `cannot_act_on_admin` (deleted or banned accounts), `user_not_found`. */
export function addAdmin(userId: number): Promise<AdminTeamMember> {
  return apiRequest<AdminTeamMember>(`/api/admin/admins/${userId}`, { method: "POST" });
}

/** Errors: `not_an_admin`, `cannot_act_on_admin` (the Super Admin can't be removed here). */
export function removeAdmin(userId: number): Promise<AdminTeamMember> {
  return apiRequest<AdminTeamMember>(`/api/admin/admins/${userId}`, { method: "DELETE" });
}

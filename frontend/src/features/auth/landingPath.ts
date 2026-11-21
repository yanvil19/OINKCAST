import type { Me } from "../../api/me";
import { readPendingInvite } from "../rooms/pendingInvite";

/**
 * Where each account lands after logging in (FRONTEND.md section 5): the welcome step first if
 * it isn't done, then back to an invite link opened before logging in, then admins on their
 * dashboard and players at home.
 */
export function landingPathFor(me: Me): string {
  if (me.onboarding.needs_onboarding) {
    return "/welcome";
  }
  const pendingInviteCode = readPendingInvite();
  if (pendingInviteCode !== null) {
    return `/join/${encodeURIComponent(pendingInviteCode)}`;
  }
  // is_admin is also true for the Super Admin.
  if (me.is_admin) {
    return "/admin";
  }
  return "/";
}

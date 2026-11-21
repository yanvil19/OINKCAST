/**
 * An invite link opened before logging in (FRONTEND.md section 8). The code is kept in this
 * browser while the player logs in, makes an account (the verify link can open in another tab)
 * and finishes the welcome step, so they land back on the invite afterwards.
 *
 * Only a convenience in localStorage: if the browser blocks storage, the player opens the link
 * again or types the code on the home page.
 */
const PENDING_INVITE_STORAGE_KEY = "oinkcast-pending-invite";

export function rememberPendingInvite(inviteCode: string): void {
  try {
    window.localStorage.setItem(PENDING_INVITE_STORAGE_KEY, inviteCode);
  } catch {
    // Storage is blocked (private window, site data off). Nothing else to do.
  }
}

export function readPendingInvite(): string | null {
  try {
    return window.localStorage.getItem(PENDING_INVITE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function forgetPendingInvite(): void {
  try {
    window.localStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
  } catch {
    // Storage is blocked, so there's nothing saved to forget.
  }
}

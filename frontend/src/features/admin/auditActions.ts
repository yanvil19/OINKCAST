// How each admin action is written in the audit log and on user pages (backend AdminAuditLog.Action).
const AUDIT_ACTION_LABELS: Record<string, string> = {
  ban_user: "Banned",
  unban_user: "Unbanned",
  adjust_coins: "Adjusted coins",
  delete_user: "Deleted account",
  reset_username: "Reset username",
  resend_verification: "Sent verification email",
  send_password_reset: "Sent password reset",
  approve_coin: "Approved coin",
  reject_coin: "Rejected coin",
  approve_frame: "Approved frame",
  reject_frame: "Rejected frame",
  resolve_report: "Closed report",
  resolve_flagged_content: "Closed text review",
  delete_room: "Deleted room",
  cancel_prediction: "Cancelled prediction",
  remove_prediction: "Removed prediction",
  update_settings: "Changed settings",
  add_admin: "Added admin",
  remove_admin: "Removed admin",
};

/** "Banned", "Adjusted coins"... An action the page doesn't know yet shows its server name. */
export function describeAuditAction(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}

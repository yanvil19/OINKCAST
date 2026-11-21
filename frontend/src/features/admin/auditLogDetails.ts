import type { AuditLogEntry } from "../../api/adminUsers";
import { formatCoinChange } from "../../components/coinChange";
import { REVIEW_STATUS_LABELS } from "./moderationLabels";
import { settingLabel } from "./systemSettingFields";

/** Short lines about what changed, from the entry's details. Empty when there's nothing to add. */
export function describeAuditDetails(entry: AuditLogEntry): string[] {
  const details = entry.details;

  if (entry.action === "update_settings") {
    return describeSettingChanges(details);
  }

  let line: string | null = null;
  if (entry.action === "adjust_coins") {
    line = describeCoinAdjustment(details);
  }
  if (entry.action === "resolve_report" || entry.action === "resolve_flagged_content") {
    line = describeReviewStatus(details.status);
  }
  if (line === null) {
    return [];
  }
  return [line];
}

/** "+50 coins (150 to 200)" */
function describeCoinAdjustment(details: Record<string, unknown>): string | null {
  const { amount, balance_before: balanceBefore, balance_after: balanceAfter } = details;
  if (typeof amount !== "number" || typeof balanceBefore !== "number" || typeof balanceAfter !== "number") {
    return null;
  }
  return `${formatCoinChange(amount)} coins (${balanceBefore.toLocaleString("en")} to ${balanceAfter.toLocaleString("en")})`;
}

/** One line per setting: "Daily gift: 50 to 80", "AI features on: On to Off". */
function describeSettingChanges(details: Record<string, unknown>): string[] {
  const changeLines: string[] = [];
  for (const [settingName, change] of Object.entries(details)) {
    if (!isOldAndNew(change)) {
      continue;
    }
    changeLines.push(
      `${settingLabel(settingName)}: ${describeValue(change.old)} to ${describeValue(change.new)}`,
    );
  }
  return changeLines;
}

function isOldAndNew(change: unknown): change is { old: unknown; new: unknown } {
  return typeof change === "object" && change !== null && "old" in change && "new" in change;
}

function describeValue(value: unknown): string {
  if (value === true) {
    return "On";
  }
  if (value === false) {
    return "Off";
  }
  if (value === "") {
    return "(empty)";
  }
  // Quotes show where a message starts and ends, even when it has its own punctuation.
  if (typeof value === "string") {
    return `"${value}"`;
  }
  return String(value);
}

/** "Handled" or "Dismissed". */
function describeReviewStatus(status: unknown): string | null {
  if (status === "reviewed" || status === "dismissed") {
    return REVIEW_STATUS_LABELS[status];
  }
  return null;
}

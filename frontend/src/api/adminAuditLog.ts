/**
 * The admin action history (BACKEND.md section 4, "Oinkcast Admin"), newest first. Every admin
 * can read it. Dates are days in Oinkcast's time zone (Asia/Manila), like "2026-11-22".
 */
import type { AuditLogEntry } from "./adminUsers";
import { apiRequest } from "./client";
import { LONG_PAGE_SIZE, pageQuery, type Page } from "./pagination";

/** Only the filters that are set are sent. */
export type AuditLogFilters = {
  adminId: number | null;
  action: string | null;
  userId: number | null;
  fromDate: string | null;
  toDate: string | null;
};

export function fetchAuditLog(page: number, filters: AuditLogFilters): Promise<Page<AuditLogEntry>> {
  const query: Record<string, string> = {};
  if (filters.adminId !== null) {
    query.admin = String(filters.adminId);
  }
  if (filters.action !== null) {
    query.action = filters.action;
  }
  if (filters.userId !== null) {
    query.user = String(filters.userId);
  }
  if (filters.fromDate !== null) {
    query.from = filters.fromDate;
  }
  if (filters.toDate !== null) {
    query.to = filters.toDate;
  }
  return apiRequest<Page<AuditLogEntry>>(`/api/admin/audit-log?${pageQuery(page, LONG_PAGE_SIZE, query)}`);
}

/** Every action name, for the filter. */
export function fetchAuditActions(): Promise<string[]> {
  return apiRequest<string[]>("/api/admin/audit-log/actions");
}

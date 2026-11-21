import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";

import { fetchAuditActions, fetchAuditLog, type AuditLogFilters } from "../../api/adminAuditLog";
import type { AuditLogEntry } from "../../api/adminUsers";
import { describeApiError } from "../../api/client";
import { nextPageNumber } from "../../api/pagination";
import { Button } from "../../components/Button";
import { formatDateTime } from "../../components/formatDate";
import { CloseIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { SelectField } from "../../components/SelectField";
import { TextButton } from "../../components/TextButton";
import { TextInput } from "../../components/TextInput";
import {
  ADMIN_TABLE_BODY_CLASSES,
  ADMIN_TABLE_CELL_CLASSES,
  ADMIN_TABLE_FRAME_CLASSES,
  ADMIN_TABLE_HEADER_CELL_CLASSES,
} from "./adminTableStyles";
import { describeAuditAction } from "./auditActions";
import { describeAuditDetails } from "./auditLogDetails";
import { RoomName } from "./RoomName";

const AUDIT_LOG_QUERY_KEY = ["admin-audit-log"];
// "2026-11-22", the only date shape the server accepts.
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

type FilterName = "admin" | "action" | "user" | "from" | "to";
type ChangeFilter = (filterName: FilterName, value: string | null) => void;

/**
 * /admin/audit-log (FRONTEND.md section 20): every admin action, newest first, with filters for
 * the admin, the action, the user it was about, and dates. The filters live in the address, so
 * a user's page can link straight to their history.
 */
export function AuditLogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFilters(searchParams);

  function changeFilter(filterName: FilterName, value: string | null) {
    const nextParams = new URLSearchParams(searchParams);
    if (value === null || value === "") {
      nextParams.delete(filterName);
    } else {
      nextParams.set(filterName, value);
    }
    setSearchParams(nextParams, { replace: true });
  }

  return (
    <section className="space-y-6">
      <h1>Audit log</h1>
      <FilterFields filters={filters} onChange={changeFilter} />
      <AuditLogResults filters={filters} onChange={changeFilter} />
    </section>
  );
}

function FilterFields({ filters, onChange }: { filters: AuditLogFilters; onChange: ChangeFilter }) {
  const actions = useQuery({
    queryKey: [...AUDIT_LOG_QUERY_KEY, "actions"],
    queryFn: fetchAuditActions,
    // The list only changes when the backend gets a new action.
    staleTime: Infinity,
  });

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <SelectField
        label="Action"
        name="action"
        value={filters.action ?? ""}
        onChange={(event) => onChange("action", event.target.value)}
      >
        <option value="">All actions</option>
        {actions.data?.map((action) => (
          <option key={action} value={action}>
            {describeAuditAction(action)}
          </option>
        ))}
      </SelectField>
      <TextInput
        label="From"
        type="date"
        name="from"
        value={filters.fromDate ?? ""}
        onChange={(event) => onChange("from", event.target.value)}
      />
      <TextInput
        label="To"
        type="date"
        name="to"
        value={filters.toDate ?? ""}
        onChange={(event) => onChange("to", event.target.value)}
      />
    </div>
  );
}

function AuditLogResults({ filters, onChange }: { filters: AuditLogFilters; onChange: ChangeFilter }) {
  const auditLog = useInfiniteQuery({
    queryKey: [...AUDIT_LOG_QUERY_KEY, "entries", filters],
    queryFn: ({ pageParam }) => fetchAuditLog(pageParam, filters),
    initialPageParam: 1,
    getNextPageParam: nextPageNumber,
  });

  if (auditLog.isPending) {
    return <p className="text-ink-soft">Loading the audit log...</p>;
  }

  if (auditLog.isError) {
    return (
      <div className="space-y-4">
        <Notice tone="error">{describeApiError(auditLog.error)}</Notice>
        <Button onClick={() => void auditLog.refetch()}>Try again</Button>
      </div>
    );
  }

  const entries = auditLog.data.pages.flatMap((page) => page.items);

  return (
    <div className="space-y-4">
      <PersonFilters filters={filters} entries={entries} onChange={onChange} />
      {entries.length === 0 ? (
        <p className="text-ink-soft">No admin actions match.</p>
      ) : (
        <AuditLogTable entries={entries} onChange={onChange} />
      )}
      {auditLog.hasNextPage && (
        <Button
          variant="secondary"
          className="w-full"
          disabled={auditLog.isFetchingNextPage}
          onClick={() => void auditLog.fetchNextPage()}
        >
          {auditLog.isFetchingNextPage ? "Loading..." : "Show more"}
        </Button>
      )}
    </div>
  );
}

type PersonFiltersProps = {
  filters: AuditLogFilters;
  entries: AuditLogEntry[];
  onChange: ChangeFilter;
};

/** "Admin: test_admin" and "About: sunny_lemon" chips that remove the filter, and how to add them. */
function PersonFilters({ filters, entries, onChange }: PersonFiltersProps) {
  const adminName = findAdminName(entries, filters.adminId);
  const userName = findUserName(entries, filters.userId);

  return (
    <div className="flex flex-wrap items-center gap-3">
      {filters.adminId !== null && (
        <FilterChip label={`Admin: ${adminName}`} onRemove={() => onChange("admin", null)} />
      )}
      {filters.userId !== null && (
        <FilterChip label={`About: ${userName}`} onRemove={() => onChange("user", null)} />
      )}
      <p className="text-sm text-ink-soft">Pick a name in the list to see only their entries.</p>
    </div>
  );
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-surface py-1 pr-1 pl-3 text-sm text-ink">
      {label}
      <button
        type="button"
        aria-label={`Remove filter ${label}`}
        className="flex size-8 items-center justify-center rounded-full hover:bg-page"
        onClick={onRemove}
      >
        <CloseIcon />
      </button>
    </span>
  );
}

function AuditLogTable({ entries, onChange }: { entries: AuditLogEntry[]; onChange: ChangeFilter }) {
  return (
    <div className={ADMIN_TABLE_FRAME_CLASSES}>
      <table className="w-full min-w-2xl text-left">
        <thead className="bg-surface">
          <tr>
            <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
              When
            </th>
            <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
              Admin
            </th>
            <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
              Action
            </th>
            <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
              About
            </th>
            <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
              Reason
            </th>
          </tr>
        </thead>
        <tbody className={ADMIN_TABLE_BODY_CLASSES}>
          {entries.map((entry) => (
            <AuditLogRow key={entry.id} entry={entry} onChange={onChange} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AuditLogRow({ entry, onChange }: { entry: AuditLogEntry; onChange: ChangeFilter }) {
  const detailLines = describeAuditDetails(entry);
  const targetUser = entry.target_user;

  return (
    <tr>
      <td className={`${ADMIN_TABLE_CELL_CLASSES} text-sm text-ink-soft`}>
        {formatDateTime(entry.created_at)}
      </td>
      <td className={ADMIN_TABLE_CELL_CLASSES}>
        <TextButton onClick={() => onChange("admin", String(entry.admin.id))}>
          {entry.admin.username}
        </TextButton>
      </td>
      <td className={ADMIN_TABLE_CELL_CLASSES}>
        <p className="font-medium">{describeAuditAction(entry.action)}</p>
        {detailLines.map((line) => (
          <p key={line} className="text-sm break-words text-ink-soft">
            {line}
          </p>
        ))}
      </td>
      <td className={`${ADMIN_TABLE_CELL_CLASSES} space-y-1`}>
        {targetUser !== null && (
          <p>
            <TextButton onClick={() => onChange("user", String(targetUser.id))}>
              {targetUser.username}
            </TextButton>
          </p>
        )}
        {entry.target_room !== null && (
          <p>
            <RoomName room={entry.target_room} />
          </p>
        )}
        {entry.target_prediction_id !== null && (
          <p className="text-sm text-ink-soft">Prediction {entry.target_prediction_id}</p>
        )}
      </td>
      <td className={`${ADMIN_TABLE_CELL_CLASSES} text-ink-soft`}>{entry.reason}</td>
    </tr>
  );
}

/** The filters in the address. Anything that isn't a valid id or date is ignored. */
function readFilters(searchParams: URLSearchParams): AuditLogFilters {
  return {
    adminId: readId(searchParams.get("admin")),
    action: searchParams.get("action") || null,
    userId: readId(searchParams.get("user")),
    fromDate: readDate(searchParams.get("from")),
    toDate: readDate(searchParams.get("to")),
  };
}

function readId(text: string | null): number | null {
  const id = Number(text);
  if (text === null || !Number.isInteger(id) || id <= 0) {
    return null;
  }
  return id;
}

function readDate(text: string | null): string | null {
  if (text === null || !DATE_PATTERN.test(text)) {
    return null;
  }
  return text;
}

function findAdminName(entries: AuditLogEntry[], adminId: number | null): string {
  const matchingEntry = entries.find((entry) => entry.admin.id === adminId);
  return matchingEntry?.admin.username ?? `user ${adminId}`;
}

function findUserName(entries: AuditLogEntry[], userId: number | null): string {
  const matchingEntry = entries.find((entry) => entry.target_user?.id === userId);
  return matchingEntry?.target_user?.username ?? `user ${userId}`;
}

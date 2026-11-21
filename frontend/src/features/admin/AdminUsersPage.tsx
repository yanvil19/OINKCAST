import { useState } from "react";

import type { AdminUserRow, UserFilter } from "../../api/adminUsers";
import { describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { formatDate } from "../../components/formatDate";
import { SearchIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { SegmentedControl, type SegmentOption } from "../../components/SegmentedControl";
import { TextInput } from "../../components/TextInput";
import { TextLink } from "../../components/TextLink";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import {
  ADMIN_TABLE_BODY_CLASSES,
  ADMIN_TABLE_CELL_CLASSES,
  ADMIN_TABLE_FRAME_CLASSES,
  ADMIN_TABLE_HEADER_CELL_CLASSES,
  ADMIN_TABLE_ROW_CLASSES,
} from "./adminTableStyles";
import { useAdminUsers } from "./adminUserQueries";
import { UserBadges } from "./UserBadges";

// Ask the server only after the admin stops typing.
const SEARCH_DELAY_MS = 300;
// The server's longest search (backend SEARCH_MAX_LENGTH).
const SEARCH_MAX_LENGTH = 100;

type FilterChoice = UserFilter | "all";

const FILTER_OPTIONS: SegmentOption<FilterChoice>[] = [
  { value: "all", label: "All" },
  { value: "banned", label: "Banned" },
  { value: "unverified", label: "Unverified" },
  { value: "new", label: "New" },
  { value: "deleted", label: "Deleted" },
];

const NUMBER_FORMAT = new Intl.NumberFormat("en");

/** /admin/users (FRONTEND.md section 20): search users by username, email or id, with filters. */
export function AdminUsersPage() {
  const [typedSearch, setTypedSearch] = useState("");
  const [filterChoice, setFilterChoice] = useState<FilterChoice>("all");
  const search = useDebouncedValue(typedSearch.trim(), SEARCH_DELAY_MS);

  let filter: UserFilter | null = null;
  if (filterChoice !== "all") {
    filter = filterChoice;
  }

  return (
    <section className="space-y-6">
      <h1>Users</h1>
      <div className="space-y-4">
        <TextInput
          label="Search by username, email or id"
          icon={<SearchIcon />}
          type="search"
          name="search"
          maxLength={SEARCH_MAX_LENGTH}
          value={typedSearch}
          onChange={(event) => setTypedSearch(event.target.value)}
        />
        {/* Five choices can be wider than a phone, so the row scrolls instead of the page. */}
        <div className="max-w-full overflow-x-auto">
          <SegmentedControl
            label="Show users"
            options={FILTER_OPTIONS}
            value={filterChoice}
            onChange={setFilterChoice}
          />
        </div>
      </div>
      <UserResults search={search} filter={filter} />
    </section>
  );
}

function UserResults({ search, filter }: { search: string; filter: UserFilter | null }) {
  const users = useAdminUsers(search, filter);

  if (users.isPending) {
    return <p className="text-ink-soft">Loading users...</p>;
  }

  if (users.isError) {
    return (
      <div className="space-y-4">
        <Notice tone="error">{describeApiError(users.error)}</Notice>
        <Button onClick={() => void users.refetch()}>Try again</Button>
      </div>
    );
  }

  const allUsers = users.data.pages.flatMap((page) => page.items);
  if (allUsers.length === 0) {
    return <p className="text-ink-soft">No users match.</p>;
  }
  // Every page carries the same total, so any page will do.
  const totalCount = users.data.pages[0]?.count ?? allUsers.length;

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-soft">
        Showing {NUMBER_FORMAT.format(allUsers.length)} of {NUMBER_FORMAT.format(totalCount)}.
      </p>
      <div className={ADMIN_TABLE_FRAME_CLASSES}>
        <table className="w-full min-w-xl text-left">
          <thead className="bg-surface">
            <tr>
              <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
                User
              </th>
              <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
                Email
              </th>
              <th scope="col" className={`${ADMIN_TABLE_HEADER_CELL_CLASSES} text-right`}>
                Coins
              </th>
              <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
                Joined
              </th>
              <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
                Last active
              </th>
            </tr>
          </thead>
          <tbody className={ADMIN_TABLE_BODY_CLASSES}>
            {allUsers.map((user) => (
              <UserRow key={user.id} user={user} />
            ))}
          </tbody>
        </table>
      </div>
      {users.hasNextPage && (
        <Button
          variant="secondary"
          className="w-full"
          disabled={users.isFetchingNextPage}
          onClick={() => void users.fetchNextPage()}
        >
          {users.isFetchingNextPage ? "Loading..." : "Show more"}
        </Button>
      )}
    </div>
  );
}

function UserRow({ user }: { user: AdminUserRow }) {
  let lastActive = "Never";
  if (user.last_active_at !== null) {
    lastActive = formatDate(user.last_active_at);
  }

  return (
    <tr className={ADMIN_TABLE_ROW_CLASSES}>
      <th scope="row" className={`${ADMIN_TABLE_CELL_CLASSES} font-normal`}>
        <span className="flex flex-wrap items-center gap-2">
          <TextLink to={`/admin/users/${user.id}`}>{user.username}</TextLink>
          <UserBadges user={user} />
        </span>
      </th>
      <td className={`${ADMIN_TABLE_CELL_CLASSES} text-ink-soft`}>{user.email}</td>
      <td className={`${ADMIN_TABLE_CELL_CLASSES} text-right font-pixel`}>
        {NUMBER_FORMAT.format(user.balance)}
      </td>
      <td className={`${ADMIN_TABLE_CELL_CLASSES} text-ink-soft`}>{formatDate(user.joined_at)}</td>
      <td className={`${ADMIN_TABLE_CELL_CLASSES} text-ink-soft`}>{lastActive}</td>
    </tr>
  );
}

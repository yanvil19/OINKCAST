import { useState } from "react";
import { useSearchParams } from "react-router";

import type { AdminUserRow, UserFilter } from "../../api/adminUsers";
import type { Page } from "../../api/pagination";
import { formatDate } from "../../components/formatDate";
import { SearchIcon } from "../../components/Icons";
import { PagedList } from "../../components/PagedList";
import { SegmentedControl, type SegmentOption } from "../../components/SegmentedControl";
import { TextInput } from "../../components/TextInput";
import { TextLink } from "../../components/TextLink";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { usePageInAddress } from "../../hooks/usePageInAddress";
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
  const [searchParams] = useSearchParams();
  // "Back" from a user's page opens the page it was on, with its search and filter.
  const [typedSearch, setTypedSearch] = useState(searchParams.get("search") ?? "");
  const [filterChoice, setFilterChoice] = useState(readFilterChoice(searchParams.get("filter")));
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

/** The filter in the address, or all users. */
function readFilterChoice(text: string | null): FilterChoice {
  const option = FILTER_OPTIONS.find(({ value }) => value === text);
  return option?.value ?? "all";
}

function UserResults({ search, filter }: { search: string; filter: UserFilter | null }) {
  const [page, goToPage] = usePageInAddress({ search, filter: filter ?? "" });
  const users = useAdminUsers(search, filter, page);

  return (
    <PagedList
      list={users}
      page={page}
      onPageChange={goToPage}
      label="Users"
      loadingText="Loading users..."
      empty={<p className="text-ink-soft">No users match.</p>}
    >
      {(usersPage) => <UserTable usersPage={usersPage} />}
    </PagedList>
  );
}

function UserTable({ usersPage }: { usersPage: Page<AdminUserRow> }) {
  const firstPlace = (usersPage.page - 1) * usersPage.page_size + 1;
  const lastPlace = firstPlace + usersPage.items.length - 1;

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-soft">
        Showing {NUMBER_FORMAT.format(firstPlace)} to {NUMBER_FORMAT.format(lastPlace)} of{" "}
        {NUMBER_FORMAT.format(usersPage.count)}.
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
            {usersPage.items.map((user) => (
              <UserRow key={user.id} user={user} />
            ))}
          </tbody>
        </table>
      </div>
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

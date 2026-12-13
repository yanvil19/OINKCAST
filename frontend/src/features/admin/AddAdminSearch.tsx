import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { addAdmin } from "../../api/adminTeam";
import type { AdminUserRow } from "../../api/adminUsers";
import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { SearchIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { ConfirmItsYou } from "../account/ConfirmItsYou";
import { useConfirmedMutation } from "../account/useConfirmedMutation";
import { ADMIN_TEAM_QUERY_KEY } from "./adminTeamQueries";
import { ADMIN_USERS_QUERY_KEY, useAdminUsers } from "./adminUserQueries";
import { UserBadges } from "./UserBadges";

// Ask the server only after the Super Admin stops typing.
const SEARCH_DELAY_MS = 300;
// The server's longest search (backend SEARCH_MAX_LENGTH).
const SEARCH_MAX_LENGTH = 100;

type Props = {
  me: Me;
  onAdded: (message: string) => void;
};

/** Find a player by username, email or id and make them an Oinkcast Admin (Super Admin only). */
export function AddAdminSearch({ me, onAdded }: Props) {
  const queryClient = useQueryClient();
  const [typedSearch, setTypedSearch] = useState("");
  const search = useDebouncedValue(typedSearch.trim(), SEARCH_DELAY_MS);

  const addition = useConfirmedMutation({
    mutationFn: (userId: number) => addAdmin(userId),
    onSuccess: async (newAdmin) => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_TEAM_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEY });
      setTypedSearch("");
      onAdded(`${newAdmin.username} is an Oinkcast Admin now. They need 2FA to open the admin area.`);
    },
  });

  return (
    <Card className="space-y-4">
      <h2 className="text-xl">Add an admin</h2>
      <TextInput
        label="Find a player by username, email or id"
        icon={<SearchIcon />}
        type="search"
        name="admin-search"
        maxLength={SEARCH_MAX_LENGTH}
        value={typedSearch}
        onChange={(event) => setTypedSearch(event.target.value)}
      />
      {addition.needsConfirmation ? (
        <ConfirmItsYou me={me} onConfirmed={addition.retry} onCancel={addition.cancel} />
      ) : (
        search !== "" && (
          <SearchResults
            search={search}
            isAdding={addition.isPending}
            onChoose={(userId) => addition.mutate(userId)}
          />
        )
      )}
      {addition.error && <Notice tone="error">{describeApiError(addition.error)}</Notice>}
    </Card>
  );
}

function SearchResults({
  search,
  isAdding,
  onChoose,
}: {
  search: string;
  isAdding: boolean;
  onChoose: (userId: number) => void;
}) {
  const users = useAdminUsers(search, null, 1);

  // Never the last search's players: the buttons make people admins.
  if (users.isPending || users.isPlaceholderData) {
    return <p className="text-ink-soft">Looking...</p>;
  }
  if (users.isError) {
    return <Notice tone="error">{describeApiError(users.error)}</Notice>;
  }

  // Only the first page: the Super Admin narrows the search instead of scrolling.
  const foundUsers = users.data.items;
  if (foundUsers.length === 0) {
    return <p className="text-ink-soft">No players match.</p>;
  }

  return (
    <>
      <p className="text-sm text-ink-soft">
        Admins can see player emails, ban players, adjust coins and moderate rooms. They need 2FA to open the
        admin area.
      </p>
      <ul aria-label="Players found" className="divide-y divide-line">
        {foundUsers.map((user) => (
          <li key={user.id} className="flex min-h-14 flex-wrap items-center justify-between gap-3 py-2">
            <span className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="text-ink">{user.username}</span>
              <span className="text-sm break-all text-ink-soft">{user.email}</span>
              <UserBadges user={user} />
            </span>
            {canBecomeAdmin(user) && (
              <Button
                variant="success"
                aria-label={`Make ${user.username} an admin`}
                disabled={isAdding}
                onClick={() => onChoose(user.id)}
              >
                Make admin
              </Button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

/** The server refuses admins, banned and deleted accounts. */
function canBecomeAdmin(user: AdminUserRow): boolean {
  return !user.is_admin && !user.is_banned && !user.is_deleted;
}

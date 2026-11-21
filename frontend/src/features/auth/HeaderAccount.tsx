import { hashKey, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";

import { logOut } from "../../api/auth";
import { UserIcon } from "../../components/Icons";
import { ME_QUERY_KEY, useMe } from "../../hooks/useMe";
import { HeaderBalance } from "../piggybank/HeaderBalance";

// Same quiet look as the footer links. min-h-11 keeps them easy to tap (STYLES.md section 11).
const HEADER_ACTION_CLASSES =
  "mono-label inline-flex min-h-11 items-center text-ink-faint transition-colors hover:text-ink";

/**
 * The right side of the top bar: "Log in" for visitors, the username and "Log out" for players,
 * plus an "Admin" link for Oinkcast Admins and the Super Admin.
 */
export function HeaderAccount() {
  const me = useMe();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const logout = useMutation({
    mutationFn: logOut,
    onSuccess: async () => {
      // Say nobody is logged in first: every open page updates, and the login page
      // doesn't send the player back home.
      queryClient.setQueryData(ME_QUERY_KEY, null);

      // Forget everything else saved for the old player (rooms, piggy bank...). Keep the
      // "me" entry itself: open pages stop hearing about logins if it's thrown away.
      const meQueryHash = hashKey(ME_QUERY_KEY);
      queryClient.removeQueries({ predicate: (query) => query.queryHash !== meQueryHash });

      // FRONTEND.md section 5: logging out ends on the login page. "replace" so Back doesn't
      // return to a page of the old player.
      await navigate("/login", { replace: true });
    },
  });

  // Still asking the server. Show nothing rather than a "Log in" link that flips away.
  if (me.isPending) {
    return null;
  }

  if (!me.data) {
    return (
      <Link to="/login" className={HEADER_ACTION_CLASSES}>
        Log in
      </Link>
    );
  }

  let logoutLabel = "Log out";
  if (logout.isError) {
    logoutLabel = "Retry log out";
  }

  return (
    <div className="flex min-w-0 items-center gap-4">
      {/* Only a shortcut: the admin pages and the admin API check the role themselves. */}
      {me.data.is_admin && (
        <Link to="/admin" className={HEADER_ACTION_CLASSES}>
          Admin
        </Link>
      )}
      {/* The piggy bank only fills up after the welcome step. */}
      {!me.data.onboarding.needs_onboarding && <HeaderBalance me={me.data} />}
      {/* The username on wider screens, a person icon on phones where space is short. */}
      <Link
        to="/profile"
        aria-label="Your profile"
        title={me.data.username}
        className={`${HEADER_ACTION_CLASSES} min-w-11 justify-center sm:min-w-0`}
      >
        <span className="sm:hidden">
          <UserIcon />
        </span>
        <span className="hidden truncate sm:inline">{me.data.username}</span>
      </Link>
      <button
        type="button"
        className={HEADER_ACTION_CLASSES}
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
      >
        {logoutLabel}
      </button>
    </div>
  );
}

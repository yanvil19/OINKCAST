import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";

import { logOut } from "../../api/auth";
import { ME_QUERY_KEY, useMe } from "../../hooks/useMe";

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
      // Forget everything saved for the old player, then show the site logged out.
      queryClient.clear();
      queryClient.setQueryData(ME_QUERY_KEY, null);
      await navigate("/");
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
      <span className="truncate mono-label text-ink-soft">{me.data.username}</span>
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

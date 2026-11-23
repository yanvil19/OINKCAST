import { Link } from "react-router";

import { UserIcon } from "../../components/Icons";
import { useMe } from "../../hooks/useMe";
import { HeaderBalance } from "../piggybank/HeaderBalance";

// Same quiet look as the footer links. min-h-11 keeps them easy to tap (STYLES.md section 11).
const HEADER_ACTION_CLASSES =
  "mono-label inline-flex min-h-11 items-center text-ink-faint transition-colors hover:text-ink";

/**
 * The right side of the top bar: "Log in" for visitors; the balance and the username for players,
 * plus an "Admin" link for Oinkcast Admins and the Super Admin. The username opens the profile,
 * which is where players log out (FRONTEND.md section 5).
 */
export function HeaderAccount() {
  const me = useMe();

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
    </div>
  );
}

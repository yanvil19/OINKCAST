import { useState } from "react";
import { Link } from "react-router";

import { FrameIcon } from "../../components/FrameIcon";
import { SpeakerIcon } from "../../components/Icons";
import { useMe } from "../../hooks/useMe";
import { HeaderBalance } from "../piggybank/HeaderBalance";

// Same quiet look as the footer links. min-h-11 keeps them easy to tap (STYLES.md section 11).
const HEADER_ACTION_CLASSES =
  "mono-label inline-flex min-h-11 items-center text-ink-faint transition-colors hover:text-ink";

/**
 * The right side of the top bar. Players open their profile from their frame,
 * and Oinkcast Admins also get a shortcut to the dashboard.
 */
export function HeaderAccount() {
  const me = useMe();
  const [isMuted, setIsMuted] = useState(false);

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
    <div className="flex items-center gap-2 sm:gap-4">
      {/* Only a shortcut: the admin pages and the admin API check the role themselves. */}
      {me.data.is_admin && (
        <Link to="/admin" className={HEADER_ACTION_CLASSES}>
          Admin
        </Link>
      )}
      {/* The piggy bank only fills up after the welcome step. */}
      {!me.data.onboarding.needs_onboarding && (
        <div className="flex items-center">
          <button
            type="button"
            aria-label="Mute sounds"
            aria-pressed={isMuted}
            title={isMuted ? "Unmute sounds" : "Mute sounds"}
            onClick={() => setIsMuted((muted) => !muted)}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-ink transition-opacity button-hover-fill-surface aria-pressed:opacity-60"
          >
            <SpeakerIcon isMuted={isMuted} />
          </button>
          <HeaderBalance me={me.data} />
        </div>
      )}
      <Link
        to="/profile"
        aria-label="Your profile"
        title={me.data.username}
        className={`${HEADER_ACTION_CLASSES} w-11 shrink-0 justify-center`}
      >
        <FrameIcon frame={me.data.frame} size="small" />
      </Link>
    </div>
  );
}

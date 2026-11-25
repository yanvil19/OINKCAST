import { BackLink } from "../../components/BackLink";
import { Button, ButtonLink } from "../../components/Button";
import { CoinIcon } from "../../components/CoinIcon";
import { formatDate } from "../../components/formatDate";
import { FrameIcon } from "../../components/FrameIcon";
import { useMe } from "../../hooks/useMe";
import { useLogOut } from "../auth/useLogOut";
import { CoinHistory } from "./CoinHistory";
import { MyFrameSettings } from "./MyFrameSettings";

/**
 * /profile (FRONTEND.md section 3): my frame, username and join date, the designer for my frame,
 * my balance and coin history, and the "Log out" button. RequireLogin has already sent visitors
 * to /login.
 */
export function ProfilePage() {
  const me = useMe();
  const { logOut, isLoggingOut, label: logOutLabel } = useLogOut();

  if (!me.data) {
    return null;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-10">
      <div className="space-y-4">
        <BackLink to="/">home</BackLink>
        {/* Stacked on phones, where a long username doesn't fit next to the frame. */}
        <section className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          <div className="pixel-frame shrink-0 bg-surface p-3 text-ink">
            <FrameIcon frame={me.data.frame} size="large" className="block" />
          </div>
          <div className="min-w-0 space-y-2">
            <p className="mono-label text-ink-faint">Profile</p>
            <h1 className="break-words">{me.data.username}</h1>
            <p className="mono-label text-ink-faint">Joined {formatDate(me.data.joined_at)}</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <ButtonLink to="/settings/account" variant="secondary">
                Account settings
              </ButtonLink>
              <Button variant="secondary" disabled={isLoggingOut} onClick={logOut}>
                {logOutLabel}
              </Button>
            </div>
          </div>
        </section>
      </div>

      <MyFrameSettings me={me.data} />

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl">Coin history</h2>
          <p className="flex items-center gap-2 font-pixel text-xl text-ink">
            <CoinIcon coin={null} size="small" />
            {me.data.balance.toLocaleString("en")}
          </p>
        </div>
        <CoinHistory />
      </section>
    </div>
  );
}

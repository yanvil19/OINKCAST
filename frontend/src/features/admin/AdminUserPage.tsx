import type { ReactNode } from "react";
import { useParams } from "react-router";

import type { AdminLedgerEntry, AdminUserDetail, AuditLogEntry, RoomReference } from "../../api/adminUsers";
import { ApiError, describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { BackLink } from "../../components/BackLink";
import { Badge } from "../../components/Badge";
import { Card } from "../../components/Card";
import { COIN_CHANGE_REASON_LABELS, formatCoinChange } from "../../components/coinChange";
import { formatDate, formatDateTime } from "../../components/formatDate";
import { Notice } from "../../components/Notice";
import { TextLink } from "../../components/TextLink";
import { useMe } from "../../hooks/useMe";
import { describeLoginProviders } from "../account/loginProviders";
import { useAdminUser } from "./adminUserQueries";
import { RoomName } from "./RoomName";
import { describeAuditAction } from "./auditActions";
import { UserActions } from "./UserActions";
import { UserBadges } from "./UserBadges";
import { UserFrame } from "./UserFrame";

/** /admin/users/:userId (FRONTEND.md section 20): one player's facts, recent coins and admin actions. */
export function AdminUserPage() {
  const { userId } = useParams();
  const userIdNumber = Number(userId);

  if (!Number.isInteger(userIdNumber) || userIdNumber <= 0) {
    return <UserNotFound />;
  }
  return <UserLoader key={userIdNumber} userId={userIdNumber} />;
}

function UserLoader({ userId }: { userId: number }) {
  const me = useMe();
  const user = useAdminUser(userId);

  if (user.error) {
    if (user.error instanceof ApiError && user.error.code === "user_not_found") {
      return <UserNotFound />;
    }
    return <Notice tone="error">{describeApiError(user.error)}</Notice>;
  }
  if (!user.data || !me.data) {
    return <p className="text-ink-soft">Loading user...</p>;
  }
  return <UserView user={user.data} me={me.data} />;
}

function UserView({ user, me }: { user: AdminUserDetail; me: Me }) {
  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <BackLink to="/admin/users">users</BackLink>
        <p className="mono-label text-ink-faint">User {user.id}</p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="break-all">{user.username}</h1>
          <UserBadges user={user} />
          {user.is_new_account && <Badge look="outline">New account</Badge>}
        </div>
        {user.is_banned && user.banned_reason && (
          <Notice tone="warning" shouldAnnounce={false}>
            Banned: {user.banned_reason}
          </Notice>
        )}
      </section>

      <UserFacts user={user} />
      <UserActions user={user} me={me} />
      <UserFrame user={user} />
      <OwnedRooms rooms={user.owned_rooms} />
      <RecentCoins entries={user.recent_ledger} />
      <RecentAdminActions userId={user.id} entries={user.recent_admin_actions} />
    </div>
  );
}

function UserFacts({ user }: { user: AdminUserDetail }) {
  return (
    <Card>
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <Fact label="Email">
          <span className="break-all">{user.email || "None"}</span>
        </Fact>
        <Fact label="Email verified">{user.email_verified ? "Yes" : "No"}</Fact>
        <Fact label="Logs in with">{describeLoginMethods(user.login_providers)}</Fact>
        <Fact label="2FA">{user.has_two_factor ? "On" : "Off"}</Fact>
        <Fact label="Coins">
          <span className="font-pixel text-lg">{user.balance.toLocaleString("en")}</span>
        </Fact>
        <Fact label="Last gift">
          {user.last_gift_at === null ? "Never" : formatDateTime(user.last_gift_at)}
        </Fact>
        <Fact label="Rooms">{user.room_count.toLocaleString("en")}</Fact>
        <Fact label="Picks">{user.pick_count.toLocaleString("en")}</Fact>
        <Fact label="Joined">{formatDate(user.joined_at)}</Fact>
        <Fact label="Last active">
          {user.last_active_at === null ? "Never" : formatDateTime(user.last_active_at)}
        </Fact>
        {user.deleted_at !== null && <Fact label="Deleted">{formatDateTime(user.deleted_at)}</Fact>}
      </dl>
    </Card>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="mono-label text-ink-faint">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}

/** "Email and password", or the social logins ("Google and Discord"). */
function describeLoginMethods(providerIds: string[]): string {
  if (providerIds.length === 0) {
    return "Email and password";
  }
  return describeLoginProviders(providerIds);
}

function OwnedRooms({ rooms }: { rooms: RoomReference[] }) {
  return (
    <Card className="space-y-3">
      <h2 className="text-xl">Rooms they own</h2>
      {rooms.length === 0 ? (
        <p className="text-ink-soft">None.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rooms.map((room) => (
            <li key={room.id} className="flex flex-wrap items-center gap-2 py-2">
              <RoomName room={room} />
              <span className="mono-label text-ink-faint">{room.visibility}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RecentCoins({ entries }: { entries: AdminLedgerEntry[] }) {
  return (
    <Card className="space-y-3">
      <h2 className="text-xl">Recent coins</h2>
      {entries.length === 0 ? (
        <p className="text-ink-soft">No coins have moved yet.</p>
      ) : (
        <ul aria-label="Recent coins" className="divide-y divide-line">
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-start justify-between gap-4 py-3">
              <div className="min-w-0 space-y-1">
                <p className="font-medium text-ink">{COIN_CHANGE_REASON_LABELS[entry.reason]}</p>
                {entry.admin !== null && (
                  <p className="text-sm break-words text-ink-soft">
                    By {entry.admin.username}: {entry.note}
                  </p>
                )}
                <p className="mono-label text-ink-faint">{formatDateTime(entry.created_at)}</p>
              </div>
              <div className="shrink-0 space-y-1 text-right">
                <p className="font-pixel text-lg text-ink">{formatCoinChange(entry.amount)}</p>
                <p className="mono-label text-ink-faint">
                  Balance {entry.balance_after.toLocaleString("en")}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RecentAdminActions({ userId, entries }: { userId: number; entries: AuditLogEntry[] }) {
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-xl">Admin actions on this user</h2>
        <TextLink to={`/admin/audit-log?user=${userId}`}>Full history in the audit log</TextLink>
      </div>
      {entries.length === 0 ? (
        <p className="text-ink-soft">None yet.</p>
      ) : (
        <ul aria-label="Admin actions on this user" className="divide-y divide-line">
          {entries.map((entry) => (
            <li key={entry.id} className="space-y-1 py-3">
              <p className="text-ink">
                <span className="font-medium">{describeAuditAction(entry.action)}</span> by{" "}
                {entry.admin.username}
              </p>
              {entry.reason !== "" && <p className="text-sm break-words text-ink-soft">{entry.reason}</p>}
              <p className="mono-label text-ink-faint">{formatDateTime(entry.created_at)}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function UserNotFound() {
  return (
    <section className="space-y-4">
      <h1>User not found</h1>
      <p className="text-ink-soft">There's no user with that number.</p>
      <TextLink to="/admin/users" className="inline-block">
        Back to users
      </TextLink>
    </section>
  );
}

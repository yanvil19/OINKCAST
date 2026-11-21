import type { ReactNode } from "react";
import { Link } from "react-router";

import type { RoomCard } from "../../api/rooms";
import { CoinIcon } from "../../components/CoinIcon";
import { GlobeIcon, LockIcon, UsersIcon } from "../../components/Icons";
import { RoleBadge } from "./RoleBadge";

type Props = {
  room: RoomCard;
  /** Something next to the card's link, like Explore's "Join" button. */
  action?: ReactNode;
};

/**
 * A room in a list (STYLES.md section 7): its coin, name, private or public, and members.
 * The whole card opens the room, and lifts a little on hover (STYLES.md section 10).
 */
export function RoomCardLink({ room, action }: Props) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-line bg-page shadow-card transition hover:shadow-card-hover motion-safe:hover:-translate-y-0.5">
      <Link to={`/rooms/${room.id}`} className="flex min-w-0 flex-1 items-center gap-4 p-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-surface">
          <CoinIcon coin={room.coin} size="medium" />
        </span>
        <span className="min-w-0 space-y-1">
          <span className="block truncate text-lg font-medium text-ink">{room.name}</span>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 mono-label text-ink-faint">
            <RoomVisibilityLabel visibility={room.visibility} />
            <span className="inline-flex items-center gap-1">
              <UsersIcon />
              {room.member_count} / {room.member_limit}
            </span>
          </span>
        </span>
        {room.my_role !== null && (
          <span className="ml-auto shrink-0">
            <RoleBadge role={room.my_role} />
          </span>
        )}
      </Link>
      {action && <div className="shrink-0 pr-4">{action}</div>}
    </li>
  );
}

type VisibilityProps = {
  visibility: RoomCard["visibility"];
};

/** "Private" with a padlock, or "Public" with a globe. */
export function RoomVisibilityLabel({ visibility }: VisibilityProps) {
  if (visibility === "public") {
    return (
      <span className="inline-flex items-center gap-1">
        <GlobeIcon />
        Public
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      <LockIcon />
      Private
    </span>
  );
}

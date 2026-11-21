import { describeApiError } from "../../api/client";
import type { RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { UsersIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { RoleBadge } from "./RoleBadge";
import { useMembers } from "./roomQueries";

type Props = {
  room: RoomDetail;
};

/** Who's in the room (FRONTEND.md section 8): the owner first, then mods, then members. */
export function MemberList({ room }: Props) {
  const members = useMembers(room.id);
  const allMembers = members.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section aria-labelledby="members-heading" className="space-y-4 rounded-xl bg-surface p-4 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 id="members-heading" className="text-xl">
          Members
        </h2>
        <p className="inline-flex items-center gap-1 mono-label text-ink-faint">
          <UsersIcon />
          {room.member_count} / {room.effective_member_limit}
        </p>
      </div>

      {members.error && <Notice tone="error">{describeApiError(members.error)}</Notice>}

      <ul aria-label="Members" className="divide-y divide-line">
        {allMembers.map((member) => (
          <li key={member.user.id} className="flex min-h-11 items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate text-ink">{member.user.username}</span>
            <RoleBadge role={member.role} />
          </li>
        ))}
      </ul>

      {members.hasNextPage && (
        <Button
          variant="secondary"
          className="w-full"
          disabled={members.isFetchingNextPage}
          onClick={() => void members.fetchNextPage()}
        >
          {members.isFetchingNextPage ? "Loading..." : "Show more"}
        </Button>
      )}
    </section>
  );
}

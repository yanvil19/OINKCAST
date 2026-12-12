import type { RoomDetail } from "../../api/rooms";
import { UsersIcon } from "../../components/Icons";
import { PagedList } from "../../components/PagedList";
import { usePageNumber } from "../../hooks/usePageNumber";
import { MemberFrame } from "./MemberFrame";
import { RoleBadge } from "./RoleBadge";
import { RoomSectionCount } from "./RoomSectionCount";
import { useMembers } from "./roomQueries";

type Props = {
  room: RoomDetail;
};

/** Who's in the room, with their frames (FRONTEND.md section 8): the owner first, then mods, then members. */
export function MemberList({ room }: Props) {
  const [page, goToPage] = usePageNumber();
  const members = useMembers(room.id, page);

  return (
    <section aria-labelledby="members-heading" className="space-y-4 rounded-xl bg-surface p-4 sm:p-6">
      <h2 className="flex items-center gap-2 text-xl">
        <span id="members-heading">Members</span>
        <RoomSectionCount icon={<UsersIcon />} count={room.member_count} limit={room.effective_member_limit} />
      </h2>

      <PagedList list={members} page={page} onPageChange={goToPage} label="Members" empty={null}>
        {(membersPage) => (
          <ul aria-label="Members" className="divide-y divide-line">
            {membersPage.items.map((member) => (
              <li key={member.user.id} className="flex items-center justify-between gap-3 py-1">
                <span className="flex min-w-0 items-center gap-1">
                  <MemberFrame room={room} member={member} />
                  <span className="min-w-0 truncate text-ink">{member.user.username}</span>
                </span>
                <RoleBadge role={member.role} />
              </li>
            ))}
          </ul>
        )}
      </PagedList>
    </section>
  );
}

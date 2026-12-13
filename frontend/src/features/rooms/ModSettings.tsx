import { useMutation, useQueryClient } from "@tanstack/react-query";

import { describeApiError } from "../../api/client";
import { setMod, type Member, type RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { FrameIcon } from "../../components/FrameIcon";
import { Notice } from "../../components/Notice";
import { PagedList } from "../../components/PagedList";
import { usePageNumber } from "../../hooks/usePageNumber";
import { RoleBadge } from "./RoleBadge";
import { membersQueryKey, useMembers } from "./roomQueries";

type Props = {
  room: RoomDetail;
};

type ModChange = {
  userId: number;
  shouldBeMod: boolean;
};

/** Pick or remove mods (owner). Mods can make, lock, resolve and cancel predictions. */
export function ModSettings({ room }: Props) {
  const queryClient = useQueryClient();
  const [page, goToPage] = usePageNumber();
  const members = useMembers(room.id, page);

  const modChange = useMutation({
    mutationFn: (change: ModChange) => setMod(room.id, change.userId, change.shouldBeMod),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: membersQueryKey(room.id) });
    },
  });

  return (
    <Card>
      <section aria-labelledby="mods-heading" className="space-y-4">
        <div className="space-y-1">
          <h2 id="mods-heading" className="text-xl">
            Mods
          </h2>
          <p className="text-sm text-ink-soft">
            Mods can create predictions, start them early, give the result and cancel them.
          </p>
        </div>

        {modChange.error && <Notice tone="error">{describeApiError(modChange.error)}</Notice>}

        <PagedList list={members} page={page} onPageChange={goToPage} label="Members and mods" empty={null}>
          {(membersPage) => (
            <ul aria-label="Members and mods" className="divide-y divide-line">
              {membersPage.items.map((member) => {
                const isChanging = modChange.isPending && modChange.variables.userId === member.user.id;
                return (
                  <li key={member.user.id} className="flex min-h-14 items-center justify-between gap-3 py-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <FrameIcon frame={member.frame} size="small" className="shrink-0" />
                      <span className="truncate text-ink">{member.user.username}</span>
                      <RoleBadge role={member.role} />
                    </span>
                    <ModButton
                      member={member}
                      isChanging={isChanging}
                      onChange={(shouldBeMod) => modChange.mutate({ userId: member.user.id, shouldBeMod })}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </PagedList>
      </section>
    </Card>
  );
}

type ModButtonProps = {
  member: Member;
  isChanging: boolean;
  onChange: (shouldBeMod: boolean) => void;
};

function ModButton({ member, isChanging, onChange }: ModButtonProps) {
  // The owner is always in charge, so there's nothing to change.
  if (member.role === "owner") {
    return null;
  }
  const isMod = member.role === "mod";
  // Names the member too, so screen readers can tell the buttons apart.
  const label = isMod ? `Remove ${member.user.username} as mod` : `Make ${member.user.username} a mod`;

  return (
    <Button
      variant={isMod ? "danger" : "success"}
      className="shrink-0"
      aria-label={label}
      disabled={isChanging}
      onClick={() => onChange(!isMod)}
    >
      {isMod ? "Remove mod" : "Make mod"}
    </Button>
  );
}

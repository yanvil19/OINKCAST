import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { removeAdmin, type AdminTeamMember } from "../../api/adminTeam";
import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Notice } from "../../components/Notice";
import { TextLink } from "../../components/TextLink";
import { useMe } from "../../hooks/useMe";
import { useConfirmedMutation } from "../account/useConfirmedMutation";
import { AddAdminSearch } from "./AddAdminSearch";
import {
  ADMIN_TABLE_BODY_CLASSES,
  ADMIN_TABLE_FRAME_CLASSES,
  ADMIN_TABLE_HEADER_CELL_CLASSES,
} from "./adminTableStyles";
import { ADMIN_TEAM_QUERY_KEY, useAdminTeam } from "./adminTeamQueries";
import { ADMIN_USERS_QUERY_KEY } from "./adminUserQueries";
import { TeamChangeDialog } from "./TeamChangeDialog";

// Like ADMIN_TABLE_CELL_CLASSES, but centered: these rows are one line next to a tall
// "Remove" button, so top-aligned text would sit above the button's middle.
const TEAM_CELL_CLASSES = "px-3 py-3 align-middle break-words";

/**
 * /admin/admins (FRONTEND.md section 20, Super Admin only): who the admins are, whether they
 * have 2FA, and adding or removing Oinkcast Admins. The server checks the role again.
 */
export function AdminTeamPage() {
  const me = useMe();
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  if (!me.data) {
    return null;
  }

  if (!me.data.is_super_admin) {
    return (
      <section className="space-y-4">
        <h1>Admins</h1>
        <Notice tone="info">Only the Super Admin can add or remove admins.</Notice>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <h1>Admins</h1>
      {doneMessage !== null && <Notice tone="success">{doneMessage}</Notice>}
      <AdminList me={me.data} onRemoved={setDoneMessage} />
      <AddAdminSearch me={me.data} onAdded={setDoneMessage} />
    </section>
  );
}

function AdminList({ me, onRemoved }: { me: Me; onRemoved: (message: string) => void }) {
  const queryClient = useQueryClient();
  const team = useAdminTeam();
  const [adminToRemove, setAdminToRemove] = useState<AdminTeamMember | null>(null);

  const removal = useConfirmedMutation({
    mutationFn: (userId: number) => removeAdmin(userId),
    onSuccess: async (formerAdmin) => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_TEAM_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEY });
      setAdminToRemove(null);
      onRemoved(`${formerAdmin.username} isn't an admin anymore.`);
    },
  });

  if (team.isPending) {
    return <p className="text-ink-soft">Loading admins...</p>;
  }
  if (team.isError) {
    return (
      <div className="space-y-4">
        <Notice tone="error">{describeApiError(team.error)}</Notice>
        <Button onClick={() => void team.refetch()}>Try again</Button>
      </div>
    );
  }

  const admins = team.data.pages.flatMap((page) => page.items);

  return (
    <div className="space-y-4">
      <div className={ADMIN_TABLE_FRAME_CLASSES}>
        <table className="w-full min-w-xl text-left">
          <thead className="bg-surface">
            <tr>
              <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
                Admin
              </th>
              <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
                Email
              </th>
              <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
                2FA
              </th>
              <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className={ADMIN_TABLE_BODY_CLASSES}>
            {admins.map((admin) => (
              <AdminRow key={admin.id} admin={admin} onRemove={() => setAdminToRemove(admin)} />
            ))}
          </tbody>
        </table>
      </div>
      {team.hasNextPage && (
        <Button
          variant="secondary"
          className="w-full"
          disabled={team.isFetchingNextPage}
          onClick={() => void team.fetchNextPage()}
        >
          {team.isFetchingNextPage ? "Loading..." : "Show more"}
        </Button>
      )}

      {adminToRemove !== null && (
        <TeamChangeDialog
          title={`Remove ${adminToRemove.username} as admin?`}
          description="They become a regular player again and lose the admin area right away. Their past actions stay in the audit log."
          confirmLabel="Remove admin"
          isDanger
          change={removal}
          me={me}
          onConfirm={() => removal.mutate(adminToRemove.id)}
          onClose={() => setAdminToRemove(null)}
        />
      )}
    </div>
  );
}

function AdminRow({ admin, onRemove }: { admin: AdminTeamMember; onRemove: () => void }) {
  return (
    <tr>
      <th scope="row" className={`${TEAM_CELL_CLASSES} font-normal`}>
        <span className="flex flex-wrap items-center gap-2">
          <TextLink to={`/admin/users/${admin.id}`}>{admin.username}</TextLink>
          {admin.is_super_admin ? <Badge>Super Admin</Badge> : <Badge look="outline">Admin</Badge>}
        </span>
      </th>
      <td className={`${TEAM_CELL_CLASSES} break-all text-ink-soft`}>{admin.email}</td>
      <td className={TEAM_CELL_CLASSES}>
        {admin.has_two_factor ? (
          "On"
        ) : (
          <span className="text-ink-soft">Off, can't open the admin area yet</span>
        )}
      </td>
      <td className={`${TEAM_CELL_CLASSES} text-right`}>
        {!admin.is_super_admin && (
          <Button variant="danger" aria-label={`Remove ${admin.username} as admin`} onClick={onRemove}>
            Remove
          </Button>
        )}
      </td>
    </tr>
  );
}

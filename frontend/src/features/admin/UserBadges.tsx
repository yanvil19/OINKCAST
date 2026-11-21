import type { AdminUserRow } from "../../api/adminUsers";
import { Badge } from "../../components/Badge";

/** "Super Admin", "Admin", "Banned" or "Deleted" next to a username. */
export function UserBadges({ user }: { user: AdminUserRow }) {
  return (
    <>
      {user.is_super_admin && <Badge>Super Admin</Badge>}
      {user.is_admin && !user.is_super_admin && <Badge>Admin</Badge>}
      {user.is_banned && <Badge look="outline">Banned</Badge>}
      {user.is_deleted && <Badge look="outline">Deleted</Badge>}
    </>
  );
}

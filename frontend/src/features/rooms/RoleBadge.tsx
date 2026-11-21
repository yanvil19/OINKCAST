import type { RoomRole } from "../../api/rooms";
import { Badge } from "../../components/Badge";

type Props = {
  role: RoomRole;
};

/** "Owner" (filled) or "Mod" (outline). Members get no badge: that's everyone else. */
export function RoleBadge({ role }: Props) {
  if (role === "owner") {
    return <Badge>Owner</Badge>;
  }
  if (role === "mod") {
    return <Badge look="outline">Mod</Badge>;
  }
  return null;
}

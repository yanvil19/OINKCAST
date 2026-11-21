import type { RoomReference } from "../../api/adminUsers";
import { Badge } from "../../components/Badge";
import { TextLink } from "../../components/TextLink";

/** A room's name as a link to the room (admins can look at any room), or plain with "Deleted". */
export function RoomName({ room }: { room: RoomReference }) {
  if (room.is_deleted) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <span className="text-ink-soft">{room.name}</span>
        <Badge look="outline">Deleted</Badge>
      </span>
    );
  }
  return <TextLink to={`/rooms/${room.id}`}>{room.name}</TextLink>;
}

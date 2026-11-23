import { useParams } from "react-router";

import { ApiError, describeApiError } from "../../api/client";
import type { RoomDetail } from "../../api/rooms";
import { BackLink } from "../../components/BackLink";
import { Notice } from "../../components/Notice";
import { TextLink } from "../../components/TextLink";
import { DeleteRoom } from "./DeleteRoom";
import { InviteCodeSettings } from "./InviteCodeSettings";
import { ModSettings } from "./ModSettings";
import { RoomCoinSettings } from "./RoomCoinSettings";
import { RoomDetailsSettings } from "./RoomDetailsSettings";
import { RoomNotFound } from "./RoomNotFound";
import { useRoom } from "./roomQueries";

/**
 * /rooms/:roomId/settings (FRONTEND.md section 8, owner only): the room's details, coin,
 * invite code and mods, and deleting the room. The server checks every change again.
 */
export function RoomSettingsPage() {
  const { roomId } = useParams();
  const roomIdNumber = Number(roomId);

  if (!Number.isInteger(roomIdNumber) || roomIdNumber <= 0) {
    return <RoomNotFound />;
  }
  return <SettingsLoader key={roomIdNumber} roomId={roomIdNumber} />;
}

function SettingsLoader({ roomId }: { roomId: number }) {
  const room = useRoom(roomId);

  if (room.error) {
    if (room.error instanceof ApiError && room.error.code === "room_not_found") {
      return <RoomNotFound />;
    }
    return <Notice tone="error">{describeApiError(room.error)}</Notice>;
  }
  if (!room.data) {
    return null;
  }
  if (room.data.my_role !== "owner") {
    return <OwnerOnly room={room.data} />;
  }
  return <SettingsView room={room.data} />;
}

function SettingsView({ room }: { room: RoomDetail }) {
  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <BackLink to={`/rooms/${room.id}`}>{room.name}</BackLink>
        <p className="mono-label text-ink-faint">Room settings</p>
        <h1 className="break-words">{room.name}</h1>
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-8">
          <RoomDetailsSettings room={room} />
          <RoomCoinSettings room={room} />
          <ModSettings room={room} />
          <DeleteRoom room={room} />
        </div>
        {/* Sharing the invite is the most used setting, so it comes first on phones. */}
        <aside aria-label="Invite" className="order-first lg:order-none">
          <InviteCodeSettings room={room} />
        </aside>
      </div>
    </div>
  );
}

/** Members and mods who open the settings link: only the owner changes settings. */
function OwnerOnly({ room }: { room: RoomDetail }) {
  return (
    <section className="space-y-4">
      <p className="mono-label text-ink-faint">Room settings</p>
      <h1>Only the owner can change this room</h1>
      <p className="text-ink-soft">Ask the room's owner if something should change.</p>
      <TextLink to={`/rooms/${room.id}`} className="inline-block">
        Back to {room.name}
      </TextLink>
    </section>
  );
}

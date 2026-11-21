import { useMutation, useQueryClient } from "@tanstack/react-query";

import { describeApiError } from "../../api/client";
import { joinPublicRoom, type RoomDetail } from "../../api/rooms";
import { Button, ButtonLink } from "../../components/Button";
import { CoinIcon } from "../../components/CoinIcon";
import { Notice } from "../../components/Notice";
import { LeaveRoomButton } from "./LeaveRoomButton";
import { RoleBadge } from "./RoleBadge";
import { RoomVisibilityLabel } from "./RoomCardLink";
import { ROOMS_QUERY_KEY, roomQueryKey } from "./roomQueries";

type Props = {
  room: RoomDetail;
};

/** The top of the room page: the room's coin, name, privacy and my role, with Join or Leave. */
export function RoomHeader({ room }: Props) {
  return (
    <section className="flex flex-col gap-6 sm:flex-row sm:items-center">
      <div className="flex size-28 shrink-0 items-center justify-center rounded-xl bg-surface">
        <CoinIcon coin={room.coin} size="large" />
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <p className="mono-label text-ink-faint">
          <RoomVisibilityLabel visibility={room.visibility} />
        </p>
        <h1 className="break-words">{room.name}</h1>
        {room.my_role !== null && <RoleBadge role={room.my_role} />}
      </div>
      <RoomHeaderAction room={room} />
    </section>
  );
}

function RoomHeaderAction({ room }: Props) {
  if (room.my_role === "owner") {
    return (
      <ButtonLink variant="secondary" to={`/rooms/${room.id}/settings`}>
        Room settings
      </ButtonLink>
    );
  }
  if (room.my_role === "member" || room.my_role === "mod") {
    return <LeaveRoomButton room={room} />;
  }
  // Admins look without joining. Owners can't leave (they delete the room in its settings).
  if (room.my_role === null && !room.viewer_is_admin) {
    return <JoinRoomButton room={room} />;
  }
  return null;
}

/** For a public room I opened from Explore or a link, before joining. */
function JoinRoomButton({ room }: Props) {
  const queryClient = useQueryClient();

  const join = useMutation({
    mutationFn: () => joinPublicRoom(room.id),
    onSuccess: async (joinedRoom) => {
      queryClient.setQueryData(roomQueryKey(room.id), joinedRoom);
      await queryClient.invalidateQueries({ queryKey: ROOMS_QUERY_KEY });
    },
  });

  if (room.is_full) {
    return (
      <div className="space-y-2">
        <Button disabled>Join room</Button>
        <p className="text-sm text-ink-soft">Room is full.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Button disabled={join.isPending} onClick={() => join.mutate()}>
        {join.isPending ? "Joining..." : "Join room"}
      </Button>
      {join.error && <Notice tone="error">{describeApiError(join.error)}</Notice>}
    </div>
  );
}

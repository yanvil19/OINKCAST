import { useMutation, useQueryClient } from "@tanstack/react-query";

import { describeApiError } from "../../api/client";
import { makeNewInviteCode, type RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { Notice } from "../../components/Notice";
import { InviteBox } from "./InviteBox";
import { roomQueryKey } from "./roomQueries";

type Props = {
  room: RoomDetail;
};

/** The invite link and code (owner), and "Make a new invite code" when the old one got around too much. */
export function InviteCodeSettings({ room }: Props) {
  const queryClient = useQueryClient();

  const newCode = useMutation({
    mutationFn: () => makeNewInviteCode(room.id),
    onSuccess: (inviteCode) => {
      queryClient.setQueryData<RoomDetail>(roomQueryKey(room.id), (savedRoom) => {
        if (savedRoom === undefined) {
          return savedRoom;
        }
        return { ...savedRoom, invite_code: inviteCode };
      });
    },
  });

  if (room.invite_code === null) {
    return null;
  }

  return (
    <div className="space-y-3">
      <InviteBox inviteCode={room.invite_code} />
      <p className="text-sm text-ink-soft">
        Making a new code disables the old link. Current members stay in the room.
      </p>
      {newCode.error && <Notice tone="error">{describeApiError(newCode.error)}</Notice>}
      <Button
        variant="success"
        className="w-full"
        disabled={newCode.isPending}
        onClick={() => newCode.mutate()}
      >
        {newCode.isPending ? "Making a new invite code..." : "Make a new invite code"}
      </Button>
    </div>
  );
}

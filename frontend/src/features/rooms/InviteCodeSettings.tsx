import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { describeApiError } from "../../api/client";
import { makeNewInviteCode, type RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { InviteBox } from "./InviteBox";
import { roomQueryKey } from "./roomQueries";

type Props = {
  room: RoomDetail;
};

/** The invite link and code (owner), and "Make a new invite code" when the old one got around too much. */
export function InviteCodeSettings({ room }: Props) {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const newCode = useMutation({
    mutationFn: () => makeNewInviteCode(room.id),
    onSuccess: (inviteCode) => {
      queryClient.setQueryData<RoomDetail>(roomQueryKey(room.id), (savedRoom) => {
        if (savedRoom === undefined) {
          return savedRoom;
        }
        return { ...savedRoom, invite_code: inviteCode };
      });
      setIsDialogOpen(false);
    },
  });

  if (room.invite_code === null) {
    return null;
  }

  return (
    <div className="space-y-3">
      <InviteBox inviteCode={room.invite_code} />
      <Button variant="success" className="w-full" onClick={() => setIsDialogOpen(true)}>
        Make a new invite code
      </Button>

      {isDialogOpen && (
        <Modal title="Make a new invite code?" onClose={() => setIsDialogOpen(false)}>
          <p className="text-ink-soft">The old link will stop working. People already in the room stay.</p>
          {newCode.error && <Notice tone="error">{describeApiError(newCode.error)}</Notice>}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              variant="success"
              className="sm:flex-1"
              disabled={newCode.isPending}
              onClick={() => newCode.mutate()}
            >
              {newCode.isPending ? "Making it..." : "Make a new code"}
            </Button>
            <Button variant="secondary" className="sm:flex-1" onClick={() => setIsDialogOpen(false)}>
              Keep the old one
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

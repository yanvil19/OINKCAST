import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { deleteRoomAsAdmin } from "../../api/adminModeration";
import { Button } from "../../components/Button";
import { ROOMS_QUERY_KEY } from "../rooms/roomQueries";
import { MODERATION_QUERY_KEY } from "./moderationQueries";
import { ReasonDialog } from "./ReasonDialog";

type Props = {
  roomId: number;
  roomName: string;
  onDeleted: () => void;
};

/** A Rose "Delete room" button, then a reason and the typed room name (FRONTEND.md section 20). */
export function DeleteRoomAsAdmin({ roomId, roomName, onDeleted }: Props) {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const deletion = useMutation({
    mutationFn: (reason: string) => deleteRoomAsAdmin(roomId, reason),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: MODERATION_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ROOMS_QUERY_KEY });
      setIsDialogOpen(false);
      onDeleted();
    },
  });

  return (
    <>
      <Button variant="danger" onClick={() => setIsDialogOpen(true)}>
        Delete room
      </Button>
      {isDialogOpen && (
        <ReasonDialog
          title={`Delete ${roomName}?`}
          confirmLabel="Delete room"
          pendingLabel="Deleting..."
          isDanger
          nameToType={roomName}
          isPending={deletion.isPending}
          error={deletion.error}
          onConfirm={(reason) => deletion.mutate(reason)}
          onClose={() => setIsDialogOpen(false)}
        >
          <p className="text-ink-soft">
            Open predictions will be cancelled and everyone gets their coins back. This can't be undone.
          </p>
        </ReasonDialog>
      )}
    </>
  );
}

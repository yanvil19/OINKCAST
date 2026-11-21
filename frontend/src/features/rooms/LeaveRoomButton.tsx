import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";

import { describeApiError } from "../../api/client";
import { leaveRoom, type RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { ROOMS_QUERY_KEY } from "./roomQueries";

type Props = {
  room: RoomDetail;
};

/** "Leave room" for members and mods (FRONTEND.md section 8). The owner deletes the room instead. */
export function LeaveRoomButton({ room }: Props) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const leave = useMutation({
    mutationFn: () => leaveRoom(room.id),
    onSuccess: async () => {
      await navigate("/", { replace: true });
      await queryClient.invalidateQueries({ queryKey: ROOMS_QUERY_KEY });
    },
  });

  return (
    <>
      <Button variant="secondary" onClick={() => setIsDialogOpen(true)}>
        Leave room
      </Button>

      {isDialogOpen && (
        <Modal title={`Leave ${room.name}?`} onClose={() => setIsDialogOpen(false)}>
          <p className="text-ink-soft">
            Your picks stay in, and you still get any rewards. {describeComingBack(room)}
          </p>
          {leave.error && <Notice tone="error">{describeApiError(leave.error)}</Notice>}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              variant="danger"
              className="sm:flex-1"
              disabled={leave.isPending}
              onClick={() => leave.mutate()}
            >
              {leave.isPending ? "Leaving..." : "Leave room"}
            </Button>
            <Button variant="secondary" className="sm:flex-1" onClick={() => setIsDialogOpen(false)}>
              Stay
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

function describeComingBack(room: RoomDetail): string {
  if (room.visibility === "public") {
    return "You can join again from Explore.";
  }
  return "To come back, you'll need an invite again.";
}

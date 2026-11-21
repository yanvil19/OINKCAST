import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";

import { describeApiError } from "../../api/client";
import { deleteRoom, type RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { ROOM_CLOSED_STATE } from "./roomClosedState";
import { roomQueryKey, ROOMS_QUERY_KEY } from "./roomQueries";

type Props = {
  room: RoomDetail;
};

/** Delete the room (owner): a Rose button, then type the room's name to be sure (FRONTEND.md section 8). */
export function DeleteRoom({ room }: Props) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  return (
    <Card>
      <section aria-labelledby="delete-room-heading" className="space-y-4">
        <h2 id="delete-room-heading" className="text-xl">
          Delete room
        </h2>
        <p className="text-ink-soft">
          Open predictions will be cancelled and everyone gets their coins back. This can't be undone.
        </p>
        <Button variant="danger" onClick={() => setIsDialogOpen(true)}>
          Delete room
        </Button>
      </section>

      {isDialogOpen && <DeleteRoomDialog room={room} onClose={() => setIsDialogOpen(false)} />}
    </Card>
  );
}

type DialogProps = Props & {
  onClose: () => void;
};

function DeleteRoomDialog({ room, onClose }: DialogProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [typedName, setTypedName] = useState("");
  const isNameTyped = typedName.trim() === room.name;

  const deletion = useMutation({
    mutationFn: () => deleteRoom(room.id),
    onSuccess: async () => {
      await navigate("/", { replace: true, state: ROOM_CLOSED_STATE });
      // The room is gone: forget it instead of asking the server again.
      queryClient.removeQueries({ queryKey: roomQueryKey(room.id) });
      await queryClient.invalidateQueries({ queryKey: ROOMS_QUERY_KEY });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isNameTyped) {
      return;
    }
    deletion.mutate();
  }

  return (
    <Modal title={`Delete ${room.name}?`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-ink-soft">
          Open predictions will be cancelled and everyone gets their coins back. Type the room name to delete
          it.
        </p>
        <TextInput
          label="Room name"
          name="confirm-room-name"
          autoComplete="off"
          value={typedName}
          onChange={(event) => setTypedName(event.target.value)}
        />
        {deletion.error && <Notice tone="error">{describeApiError(deletion.error)}</Notice>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            type="submit"
            variant="danger"
            className="sm:flex-1"
            disabled={!isNameTyped || deletion.isPending}
          >
            {deletion.isPending ? "Deleting..." : "Delete room"}
          </Button>
          <Button variant="secondary" className="sm:flex-1" onClick={onClose}>
            Keep it
          </Button>
        </div>
      </form>
    </Modal>
  );
}

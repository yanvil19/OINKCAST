import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { describeApiError } from "../../api/client";
import { createRoom, type RoomDetail, type RoomVisibility } from "../../api/rooms";
import { Button } from "../../components/Button";
import { Notice } from "../../components/Notice";
import { MemberLimitField } from "./MemberLimitField";
import { MY_ROOMS_QUERY_KEY } from "./roomQueries";
import { RoomDetailsFields } from "./RoomDetailsFields";

const STARTING_MEMBER_LIMIT = 10;

type Props = {
  onCreated: (room: RoomDetail) => void;
};

/** Step 1 of making a room: its name, private or public, and member limit. */
export function CreateRoomForm({ onCreated }: Props) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState<RoomVisibility>("private");
  const [memberLimitText, setMemberLimitText] = useState(String(STARTING_MEMBER_LIMIT));

  const roomCreation = useMutation({
    mutationFn: createRoom,
    onSuccess: async (room) => {
      await queryClient.invalidateQueries({ queryKey: MY_ROOMS_QUERY_KEY });
      onCreated(room);
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    roomCreation.mutate({ name: name.trim(), visibility, member_limit: Number(memberLimitText) });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <RoomDetailsFields
        name={name}
        onNameChange={setName}
        visibility={visibility}
        onVisibilityChange={setVisibility}
      />

      <MemberLimitField value={memberLimitText} onChange={setMemberLimitText} />

      {roomCreation.error && <Notice tone="error">{describeApiError(roomCreation.error)}</Notice>}

      <Button type="submit" variant="success" className="w-full" disabled={roomCreation.isPending}>
        {roomCreation.isPending ? "Making your room..." : "Next: design the coin"}
      </Button>
    </form>
  );
}

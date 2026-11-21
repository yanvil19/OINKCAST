import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { describeApiError } from "../../api/client";
import { createRoom, type RoomDetail, type RoomVisibility } from "../../api/rooms";
import { Button } from "../../components/Button";
import { UsersIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { useSiteConfig } from "../../hooks/useSiteConfig";
import { MY_ROOMS_QUERY_KEY } from "./roomQueries";
import { RoomDetailsFields } from "./RoomDetailsFields";

// The smallest room: you and one friend (backend MEMBER_LIMIT_LOWEST).
const MEMBER_LIMIT_LOWEST = 2;
const STARTING_MEMBER_LIMIT = 10;

type Props = {
  onCreated: (room: RoomDetail) => void;
};

/** Step 1 of making a room: its name, private or public, and member limit. */
export function CreateRoomForm({ onCreated }: Props) {
  const queryClient = useQueryClient();
  const siteConfig = useSiteConfig();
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

  const highestMemberLimit = siteConfig.data?.limits.free_room_member_limit;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <RoomDetailsFields
        name={name}
        onNameChange={setName}
        visibility={visibility}
        onVisibilityChange={setVisibility}
      />

      <div className="space-y-2">
        <TextInput
          label="Member limit"
          icon={<UsersIcon />}
          type="number"
          name="member-limit"
          inputMode="numeric"
          min={MEMBER_LIMIT_LOWEST}
          max={highestMemberLimit}
          required
          value={memberLimitText}
          onChange={(event) => setMemberLimitText(event.target.value)}
        />
        {highestMemberLimit !== undefined && (
          <p className="text-sm text-ink-faint">
            {MEMBER_LIMIT_LOWEST} to {highestMemberLimit} people, you included.
          </p>
        )}
      </div>

      {roomCreation.error && <Notice tone="error">{describeApiError(roomCreation.error)}</Notice>}

      <Button type="submit" className="w-full" disabled={roomCreation.isPending}>
        {roomCreation.isPending ? "Making your room..." : "Next: design the coin"}
      </Button>
    </form>
  );
}

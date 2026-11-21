import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { describeApiError } from "../../api/client";
import { updateRoom, type RoomDetail, type RoomDetailsChange, type RoomVisibility } from "../../api/rooms";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Notice } from "../../components/Notice";
import { MemberLimitField } from "./MemberLimitField";
import { MY_ROOMS_QUERY_KEY, roomQueryKey } from "./roomQueries";
import { RoomDetailsFields } from "./RoomDetailsFields";

type Props = {
  room: RoomDetail;
};

/** The room's name, private or public, and member limit (owner). Only what changed is sent. */
export function RoomDetailsSettings({ room }: Props) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(room.name);
  const [visibility, setVisibility] = useState<RoomVisibility>(room.visibility);
  const [memberLimitText, setMemberLimitText] = useState(String(room.member_limit));

  const save = useMutation({
    mutationFn: (change: RoomDetailsChange) => updateRoom(room.id, change),
    onSuccess: async (updatedRoom) => {
      queryClient.setQueryData(roomQueryKey(room.id), updatedRoom);
      await queryClient.invalidateQueries({ queryKey: MY_ROOMS_QUERY_KEY });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const change: RoomDetailsChange = {};
    const trimmedName = name.trim();
    if (trimmedName !== room.name) {
      change.name = trimmedName;
    }
    if (visibility !== room.visibility) {
      change.visibility = visibility;
    }
    const memberLimit = Number(memberLimitText);
    if (memberLimit !== room.member_limit) {
      change.member_limit = memberLimit;
    }
    save.mutate(change);
  }

  return (
    <Card>
      <section aria-labelledby="room-details-heading" className="space-y-6">
        <h2 id="room-details-heading" className="text-xl">
          Room details
        </h2>
        <form onSubmit={handleSubmit} className="space-y-6">
          <RoomDetailsFields
            name={name}
            onNameChange={setName}
            visibility={visibility}
            onVisibilityChange={setVisibility}
          />
          <MemberLimitField value={memberLimitText} onChange={setMemberLimitText} />

          {save.error && <Notice tone="error">{describeApiError(save.error)}</Notice>}
          {save.isSuccess && <Notice tone="success">Saved.</Notice>}

          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving..." : "Save details"}
          </Button>
        </form>
      </section>
    </Card>
  );
}

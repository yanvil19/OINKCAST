import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";

import { describeApiError } from "../../api/client";
import { joinByInviteCode } from "../../api/rooms";
import { Button } from "../../components/Button";
import { TicketIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { MY_ROOMS_QUERY_KEY, roomQueryKey } from "./roomQueries";

// The server reads at most 20 characters of a code ("BUNNY-7KQ2MX" is 12).
const INVITE_CODE_MAX_LENGTH = 20;

/** "Have a room code?" on the player home (FRONTEND.md section 8): type it to join, e.g. BUNNY-7KQ2MX. */
export function JoinWithCode() {
  const [typedCode, setTypedCode] = useState("");
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const join = useMutation({
    mutationFn: joinByInviteCode,
    onSuccess: async (room) => {
      queryClient.setQueryData(roomQueryKey(room.id), room);
      await navigate(`/rooms/${room.id}`);
      await queryClient.invalidateQueries({ queryKey: MY_ROOMS_QUERY_KEY });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    join.mutate(typedCode.trim());
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby="join-with-code-heading"
      className="space-y-4 rounded-xl bg-surface p-4 sm:p-6"
    >
      <h2 id="join-with-code-heading" className="text-xl">
        Have a room code?
      </h2>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="sm:flex-1">
          <TextInput
            label="Room code"
            icon={<TicketIcon />}
            name="room-code"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={INVITE_CODE_MAX_LENGTH}
            required
            value={typedCode}
            onChange={(event) => setTypedCode(event.target.value)}
          />
        </div>
        <Button type="submit" className="sm:min-h-12" disabled={join.isPending}>
          {join.isPending ? "Joining..." : "Join"}
        </Button>
      </div>
      {join.error && <Notice tone="error">{describeApiError(join.error)}</Notice>}
    </form>
  );
}

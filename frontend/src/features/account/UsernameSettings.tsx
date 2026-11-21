import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { changeUsername } from "../../api/account";
import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { Button } from "../../components/Button";
import { formatDateTime } from "../../components/formatDate";
import { Notice } from "../../components/Notice";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { UsernameField } from "../onboarding/UsernameField";

type Props = {
  me: Me;
};

/**
 * Change the username (FRONTEND.md section 6): the same rules and live "is it free?" hint as the
 * welcome step, once every 30 days. The server checks the name and the 30 days again.
 */
export function UsernameSettings({ me }: Props) {
  const queryClient = useQueryClient();
  const [newUsername, setNewUsername] = useState("");

  const usernameChange = useMutation({
    mutationFn: changeUsername,
    onSuccess: (updatedMe) => {
      queryClient.setQueryData(ME_QUERY_KEY, updatedMe);
      setNewUsername("");
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    usernameChange.mutate(newUsername.trim());
  }

  const nextChangeAt = me.username_change_available_at;
  const mustWait = nextChangeAt !== null && Date.parse(nextChangeAt) > Date.parse(me.server_time);

  return (
    <div className="space-y-4">
      <h2 className="text-xl">Username</h2>
      <p className="text-ink-soft">
        You're <span className="font-medium text-ink">{me.username}</span>. Everyone in your rooms sees this
        name. You can change it once every 30 days.
      </p>

      {usernameChange.isSuccess && <Notice tone="success">Your new username is saved.</Notice>}

      {mustWait ? (
        <Notice tone="info">You can change your username again on {formatDateTime(nextChangeAt)}.</Notice>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <UsernameField value={newUsername} onChange={setNewUsername} label="New username" />
          {usernameChange.error && <Notice tone="error">{describeApiError(usernameChange.error)}</Notice>}
          <Button type="submit" disabled={usernameChange.isPending}>
            {usernameChange.isPending ? "Saving..." : "Change username"}
          </Button>
        </form>
      )}
    </div>
  );
}

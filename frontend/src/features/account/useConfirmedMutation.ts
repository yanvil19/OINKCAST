import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { isReauthenticationRequired } from "../../api/allauth";

type Options<Variables, Result> = {
  mutationFn: (variables: Variables) => Promise<Result>;
  onSuccess?: (result: Result) => void | Promise<void>;
};

/**
 * A change to how the player logs in (2FA, password, email). allauth only allows those within
 * 5 minutes of "confirm it's you" (SECURITY.md section 22), so when it asks for that,
 * `needsConfirmation` turns on. Show <ConfirmItsYou> then: its `onConfirmed` is `retry`, which
 * makes the same change again, and its `onCancel` is `cancel`.
 */
export function useConfirmedMutation<Variables, Result>({
  mutationFn,
  onSuccess,
}: Options<Variables, Result>) {
  // In an object, so a change without values (`undefined`) still counts as waiting.
  const [waitingChange, setWaitingChange] = useState<{ variables: Variables } | null>(null);

  const mutation = useMutation({
    mutationFn,
    onSuccess: (result) => onSuccess?.(result),
    onError: (error, variables) => {
      if (isReauthenticationRequired(error)) {
        setWaitingChange({ variables });
      }
    },
  });

  function retry() {
    if (waitingChange === null) {
      return;
    }
    setWaitingChange(null);
    mutation.mutate(waitingChange.variables);
  }

  function cancel() {
    setWaitingChange(null);
    mutation.reset();
  }

  const needsConfirmation = waitingChange !== null;

  return {
    mutate: mutation.mutate,
    isPending: mutation.isPending,
    // "Confirm it's you first" isn't shown as an error: the confirmation form takes its place.
    error: needsConfirmation ? null : mutation.error,
    needsConfirmation,
    retry,
    cancel,
  };
}

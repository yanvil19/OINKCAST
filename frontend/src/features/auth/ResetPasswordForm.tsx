import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { resetPassword } from "../../api/auth";
import { ApiError, describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { LockIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { NewPasswordField } from "./NewPasswordField";

// allauth's code for a reset key that's too old (1 hour), already used, or made up.
export const EXPIRED_RESET_KEY_CODE = "invalid_password_reset";

const DIFFERENT_PASSWORDS_MESSAGE = "The two passwords don't match. Type the same one twice.";

type Props = {
  /** The key from the reset link. */
  resetKey: string;
  /** The email of the account the link is for. */
  accountEmail: string;
  onPasswordChanged: () => void;
  /** The link stopped working while the player was typing (e.g. it was used in another tab). */
  onLinkExpired: () => void;
};

/** Pick a new password, typed twice so a typo doesn't lock the player out (FRONTEND.md section 6). */
export function ResetPasswordForm({ resetKey, accountEmail, onPasswordChanged, onLinkExpired }: Props) {
  const queryClient = useQueryClient();
  const [password, setPassword] = useState("");
  const [passwordAgain, setPasswordAgain] = useState("");
  const [hasDifferentPasswords, setHasDifferentPasswords] = useState(false);

  const reset = useMutation({
    mutationFn: (newPassword: string) => resetPassword(resetKey, newPassword),
    onSuccess: async () => {
      onPasswordChanged();
      // If this browser was logged in to the same account, Django ended that login when the
      // password changed. Ask the server who is logged in now, so the top bar is right.
      await queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === EXPIRED_RESET_KEY_CODE) {
        onLinkExpired();
      }
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== passwordAgain) {
      setHasDifferentPasswords(true);
      return;
    }
    setHasDifferentPasswords(false);
    reset.mutate(password);
  }

  let errorMessage: string | null = null;
  if (hasDifferentPasswords) {
    errorMessage = DIFFERENT_PASSWORDS_MESSAGE;
  } else if (reset.error) {
    errorMessage = describeApiError(reset.error);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <p className="text-ink-soft">
        Pick a new password for <span className="font-medium text-ink">{accountEmail}</span>.
      </p>

      {/* Not shown: tells password managers which account the new password belongs to. */}
      <input type="email" name="email" autoComplete="username" value={accountEmail} readOnly hidden />

      <div className="space-y-4">
        <NewPasswordField
          label="New password"
          name="password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <TextInput
          label="Type it again"
          icon={<LockIcon />}
          type="password"
          name="password-again"
          autoComplete="new-password"
          required
          value={passwordAgain}
          onChange={(event) => setPasswordAgain(event.target.value)}
        />
      </div>

      {errorMessage !== null && <Notice tone="error">{errorMessage}</Notice>}

      <Button type="submit" className="w-full" disabled={reset.isPending}>
        {reset.isPending ? "Saving..." : "Save new password"}
      </Button>
    </form>
  );
}

import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { changePassword } from "../../api/account";
import type { Me } from "../../api/me";
import { Button } from "../../components/Button";
import { LockIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { describeLoginError } from "../auth/loginMessages";
import { NewPasswordField } from "../auth/NewPasswordField";
import { describeLoginProviders } from "./loginProviders";

type Props = {
  me: Me;
};

/**
 * Change the password (FRONTEND.md section 6): the current password, then a new one. Google and
 * Discord accounts have no password, so they see how they log in instead.
 */
export function PasswordSettings({ me }: Props) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const passwordChange = useMutation({
    mutationFn: () => changePassword(currentPassword, newPassword),
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
    },
  });

  if (!me.has_password) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl">Password</h2>
        <p className="text-ink-soft">
          You log in with {describeLoginProviders(me.login_providers)}, so there's no Oinkcast password to
          change.
        </p>
      </div>
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    passwordChange.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="text-xl">Password</h2>

      <TextInput
        label="Current password"
        icon={<LockIcon />}
        type="password"
        name="current-password"
        autoComplete="current-password"
        required
        value={currentPassword}
        onChange={(event) => setCurrentPassword(event.target.value)}
      />
      <NewPasswordField
        label="New password"
        name="new-password"
        required
        value={newPassword}
        onChange={(event) => setNewPassword(event.target.value)}
      />

      {passwordChange.isSuccess && (
        <Notice tone="success">Password changed! We emailed you to let you know.</Notice>
      )}
      {passwordChange.error && <Notice tone="error">{describeLoginError(passwordChange.error)}</Notice>}

      <Button type="submit" disabled={passwordChange.isPending}>
        {passwordChange.isPending ? "Saving..." : "Change password"}
      </Button>
    </form>
  );
}

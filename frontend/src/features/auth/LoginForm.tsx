import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";

import { logInWithPassword } from "../../api/auth";
import { Button } from "../../components/Button";
import { LockIcon, MailIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { TextLink } from "../../components/TextLink";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { describeLoginError } from "./loginMessages";
import { rememberTwoFactorStepIsNext } from "./pendingLoginStep";

type LoginDetails = {
  email: string;
  password: string;
};

/**
 * Email and password login. When it works, LoginPage sends the player to their landing page.
 * Accounts with 2FA go to the 2FA step. Accounts that haven't verified their email stay here:
 * allauth emails them a new link.
 */
export function LoginForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const login = useMutation({
    mutationFn: (details: LoginDetails) => logInWithPassword(details.email, details.password),
    onSuccess: async (result) => {
      if (result === "logged_in") {
        // Ask the server who is logged in now. As soon as it knows, LoginPage sends the
        // player to their landing page (admins to their dashboard).
        await queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
        return;
      }
      if (result === "needs_two_factor") {
        rememberTwoFactorStepIsNext(queryClient);
        await navigate("/login/2fa");
      }
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    login.mutate({ email, password });
  }

  const isWaitingForEmailVerification = login.data === "needs_email_verification";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <TextInput
        label="Email"
        icon={<MailIcon />}
        type="email"
        name="email"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <TextInput
        label="Password"
        icon={<LockIcon />}
        type="password"
        name="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      {login.error && <Notice tone="error">{describeLoginError(login.error)}</Notice>}
      {isWaitingForEmailVerification && (
        <Notice tone="info">
          Check your inbox! We sent a link to verify your email. Open it, then log in.
        </Notice>
      )}

      <Button type="submit" className="w-full" disabled={login.isPending}>
        {login.isPending ? "Logging in..." : "Log in"}
      </Button>
      <TextLink to="/forgot-password" className="inline-flex min-h-11 items-center text-sm">
        Forgot your password?
      </TextLink>
    </form>
  );
}

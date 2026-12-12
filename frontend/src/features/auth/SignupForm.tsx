import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { signUp, type NewAccount } from "../../api/auth";
import { describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { MailIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { CountryField } from "../account/CountryField";
import { UsernameField } from "../onboarding/UsernameField";
import { NewPasswordField } from "./NewPasswordField";

/** The email and password the player signed up with, for "Resend email" (CheckInbox). */
export type SignupDetails = {
  email: string;
  password: string;
};

type Props = {
  /** Called when the account is made and its email needs verifying. */
  onSignedUp: (details: SignupDetails) => void;
};

/**
 * Email sign-up (FRONTEND.md section 6): email, username, password and the optional country.
 * The form shows the server's message when a rule fails (a weak password, a taken username).
 */
export function SignupForm({ onSignedUp }: Props) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState("");

  const signup = useMutation({
    mutationFn: (newAccount: NewAccount) => signUp(newAccount),
    onSuccess: async (result, newAccount) => {
      if (result === "needs_email_verification") {
        onSignedUp({ email: newAccount.email, password: newAccount.password });
        return;
      }
      // This browser was already logged in. Ask the server who it is: SignupPage then sends
      // them to their landing page.
      await queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    signup.mutate({ email, username: username.trim(), password, country });
  }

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
      {/* Visitors aren't logged in, so the server checks the name when the form is sent. */}
      <UsernameField value={username} onChange={setUsername} shouldCheckAvailability={false} />
      <NewPasswordField
        label="Password"
        name="password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <CountryField value={country} onChange={setCountry} />

      {signup.error && <Notice tone="error">{describeApiError(signup.error)}</Notice>}

      <Button type="submit" variant="success" className="w-full" disabled={signup.isPending}>
        {signup.isPending ? "Making your account..." : "Sign up"}
      </Button>
    </form>
  );
}

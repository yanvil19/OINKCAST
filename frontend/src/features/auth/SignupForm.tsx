import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { signUp } from "../../api/auth";
import { describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { MailIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { NewPasswordField } from "./NewPasswordField";

/** The email and password the player signed up with. */
export type SignupDetails = {
  email: string;
  password: string;
};

type Props = {
  /** Called when the account is made and its email needs verifying. */
  onSignedUp: (details: SignupDetails) => void;
};

/** Email and password sign-up (FRONTEND.md section 6). The form shows the server's message when a password rule fails. */
export function SignupForm({ onSignedUp }: Props) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const signup = useMutation({
    mutationFn: (details: SignupDetails) => signUp(details.email, details.password),
    onSuccess: async (result, details) => {
      if (result === "needs_email_verification") {
        onSignedUp(details);
        return;
      }
      // This browser was already logged in. Ask the server who it is: SignupPage then sends
      // them to their landing page.
      await queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    signup.mutate({ email, password });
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
      <NewPasswordField
        label="Password"
        name="password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      {signup.error && <Notice tone="error">{describeApiError(signup.error)}</Notice>}

      <Button type="submit" className="w-full" disabled={signup.isPending}>
        {signup.isPending ? "Making your account..." : "Sign up"}
      </Button>
    </form>
  );
}

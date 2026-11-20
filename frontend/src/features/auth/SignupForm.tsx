import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";

import { signUp } from "../../api/auth";
import { describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { LockIcon, MailIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { ME_QUERY_KEY } from "../../hooks/useMe";

/** The email and password the player signed up with. */
export type SignupDetails = {
  email: string;
  password: string;
};

type Props = {
  /** Called when the account is made and its email needs verifying. */
  onSignedUp: (details: SignupDetails) => void;
};

/**
 * Email and password sign-up (FRONTEND.md section 6). The password rules are the server's
 * (at least 8 characters, not too common, not only numbers, not like the email): the form shows
 * its message when one fails.
 */
export function SignupForm({ onSignedUp }: Props) {
  const queryClient = useQueryClient();
  const passwordHintId = useId();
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
      <div className="space-y-2">
        <TextInput
          label="Password"
          icon={<LockIcon />}
          type="password"
          name="password"
          autoComplete="new-password"
          required
          aria-describedby={passwordHintId}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <p id={passwordHintId} className="text-sm text-ink-faint">
          At least 8 characters, and not only numbers.
        </p>
      </div>

      {signup.error && <Notice tone="error">{describeApiError(signup.error)}</Notice>}

      <Button type="submit" className="w-full" disabled={signup.isPending}>
        {signup.isPending ? "Making your account..." : "Sign up"}
      </Button>
    </form>
  );
}

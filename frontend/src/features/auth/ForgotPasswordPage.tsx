import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { requestPasswordReset } from "../../api/auth";
import { describeApiError } from "../../api/client";
import { BackLink } from "../../components/BackLink";
import { Button } from "../../components/Button";
import { CardPage } from "../../components/CardPage";
import { MailIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { TextLink } from "../../components/TextLink";

/**
 * "Forgot your password?" (FRONTEND.md section 6): emails a link to /reset-password/:key.
 * Once sent, it says the same thing for every email, so nobody can find out which emails have
 * accounts.
 */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const resetRequest = useMutation({ mutationFn: requestPasswordReset });

  function handleEmailChange(newEmail: string) {
    setEmail(newEmail);
    // The "we sent a reset link" notice was about the email typed before.
    if (resetRequest.isSuccess) {
      resetRequest.reset();
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    resetRequest.mutate(email);
  }

  return (
    <CardPage
      backLink={<BackLink to="/login">login</BackLink>}
      label="No problem"
      heading="Forgot your password?"
      footer={
        <>
          Remembered it? <TextLink to="/login">Log in</TextLink>
        </>
      }
    >
      <p className="text-ink-soft">
        Enter the email you log in with. We'll send you a link to pick a new password.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <TextInput
          label="Email"
          icon={<MailIcon />}
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => handleEmailChange(event.target.value)}
        />

        {resetRequest.isSuccess && (
          <Notice tone="info">
            If an account exists for this email, we sent a reset link. It can take a minute to arrive.
          </Notice>
        )}
        {resetRequest.error && <Notice tone="error">{describeApiError(resetRequest.error)}</Notice>}

        <Button type="submit" className="w-full" disabled={resetRequest.isPending}>
          {resetRequest.isPending ? "Sending..." : "Send reset link"}
        </Button>
      </form>
    </CardPage>
  );
}

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useParams } from "react-router";

import { verifyEmail } from "../../api/auth";
import { ApiError, describeApiError } from "../../api/client";
import { Button, ButtonLink } from "../../components/Button";
import { Card } from "../../components/Card";
import { useMe } from "../../hooks/useMe";
import { landingPathFor } from "./landingPath";

// allauth's code for a key that's too old (3 days), already used, or made up.
const EXPIRED_KEY_CODE = "invalid_or_expired_key";

/**
 * The page the verification email links to (FRONTEND.md section 6): it confirms the email with
 * the key from the link, then says it worked, or that the link expired.
 *
 * Confirming doesn't log anyone in, so new players log in next (and then do the welcome step).
 * There's no resend button here: logging in with an unverified email sends a new link.
 */
export function VerifyEmailPage() {
  const { key = "" } = useParams();
  const me = useMe();

  // A query rather than a mutation, so it runs once when the page opens. A key works only
  // once: never ask again for the same key (no retries, never stale).
  const verification = useQuery({
    queryKey: ["verify-email", key],
    queryFn: () => verifyEmail(key),
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  if (verification.isPending) {
    return <VerifyEmailMessage heading="Checking your link..." />;
  }

  if (verification.isError) {
    const error = verification.error;
    if (error instanceof ApiError && error.code === EXPIRED_KEY_CODE) {
      return (
        <VerifyEmailMessage heading="This link expired">
          <p className="text-ink-soft">
            It's too old or was already used. Log in with your email and password: if your email still needs
            verifying, we'll send you a new link.
          </p>
          <ButtonLink to="/login" className="w-full">
            Log in
          </ButtonLink>
        </VerifyEmailMessage>
      );
    }

    return (
      <VerifyEmailMessage heading="That didn't work">
        <p className="text-ink-soft">{describeApiError(error)}</p>
        <Button className="w-full" onClick={() => void verification.refetch()}>
          Try again
        </Button>
      </VerifyEmailMessage>
    );
  }

  // Someone who was already logged in (e.g. checking a link in the same browser) goes on from here.
  if (me.data) {
    return (
      <VerifyEmailMessage heading="Your email is verified!">
        <ButtonLink to={landingPathFor(me.data)} className="w-full">
          Continue
        </ButtonLink>
      </VerifyEmailMessage>
    );
  }

  return (
    <VerifyEmailMessage heading="Your email is verified!">
      <p className="text-ink-soft">Log in to finish setting up your account.</p>
      <ButtonLink to="/login" className="w-full">
        Log in
      </ButtonLink>
    </VerifyEmailMessage>
  );
}

type VerifyEmailMessageProps = {
  heading: string;
  children?: ReactNode;
};

/** The page's frame: a heading, then what to do next in a card. */
function VerifyEmailMessage({ heading, children }: VerifyEmailMessageProps) {
  return (
    <section className="mx-auto max-w-md space-y-8">
      <div className="space-y-4">
        <p className="mono-label text-ink-faint">Verify email</p>
        <h1>{heading}</h1>
      </div>
      {children !== undefined && <Card className="space-y-6">{children}</Card>}
    </section>
  );
}

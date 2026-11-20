import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router";

import { checkPasswordResetKey } from "../../api/auth";
import { ApiError, describeApiError } from "../../api/client";
import { Button, ButtonLink } from "../../components/Button";
import { AuthPageFrame } from "./AuthPageFrame";
import { EXPIRED_RESET_KEY_CODE, ResetPasswordForm } from "./ResetPasswordForm";

const PAGE_LABEL = "Reset password";

type Outcome = "password_changed" | "link_expired";

/**
 * The page the reset email links to (FRONTEND.md section 6). It checks the key from the link
 * first, so nobody types a new password into a link that already expired. Then: a new password,
 * typed twice, and "Log in". Resetting doesn't log anyone in.
 */
export function ResetPasswordPage() {
  const { key = "" } = useParams();
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  // A query, so the check runs once when the page opens. No retries: a made-up key won't get
  // better, and allauth allows only a few tries a minute.
  const keyCheck = useQuery({
    queryKey: ["password-reset-key", key],
    queryFn: () => checkPasswordResetKey(key),
    retry: false,
    staleTime: Infinity,
  });

  if (outcome === "password_changed") {
    return <PasswordChanged />;
  }
  if (outcome === "link_expired") {
    return <LinkExpired />;
  }

  if (keyCheck.isPending) {
    return <AuthPageFrame label={PAGE_LABEL} heading="Checking your link..." />;
  }

  if (keyCheck.isError) {
    const error = keyCheck.error;
    if (error instanceof ApiError && error.code === EXPIRED_RESET_KEY_CODE) {
      return <LinkExpired />;
    }

    return (
      <AuthPageFrame label={PAGE_LABEL} heading="That didn't work">
        <p className="text-ink-soft">{describeApiError(error)}</p>
        <Button className="w-full" onClick={() => void keyCheck.refetch()}>
          Try again
        </Button>
      </AuthPageFrame>
    );
  }

  return (
    <AuthPageFrame label={PAGE_LABEL} heading="Pick a new password">
      <ResetPasswordForm
        resetKey={key}
        accountEmail={keyCheck.data}
        onPasswordChanged={() => setOutcome("password_changed")}
        onLinkExpired={() => setOutcome("link_expired")}
      />
    </AuthPageFrame>
  );
}

function PasswordChanged() {
  return (
    <AuthPageFrame label={PAGE_LABEL} heading="Password changed!">
      <p className="text-ink-soft">Log in with your new password.</p>
      <ButtonLink to="/login" className="w-full">
        Log in
      </ButtonLink>
    </AuthPageFrame>
  );
}

/** A key that's too old (1 hour), already used, or made up. */
function LinkExpired() {
  return (
    <AuthPageFrame label={PAGE_LABEL} heading="This link expired">
      <p className="text-ink-soft">
        It's too old or was already used. Reset links work for 1 hour, and only once.
      </p>
      <ButtonLink to="/forgot-password" className="w-full">
        Get a new link
      </ButtonLink>
    </AuthPageFrame>
  );
}

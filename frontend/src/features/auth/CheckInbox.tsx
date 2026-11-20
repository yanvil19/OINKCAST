import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";

import { resendVerificationEmail } from "../../api/auth";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Notice } from "../../components/Notice";
import { TextLink } from "../../components/TextLink";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { describeLoginError } from "./loginMessages";
import type { SignupDetails } from "./SignupForm";
import { useResendCooldown } from "./useResendCooldown";

const SECONDS_PER_MINUTE = 60;

type Props = {
  signupDetails: SignupDetails;
};

/**
 * After signing up: "Check your inbox!" with a "Resend email" button that waits 3 minutes
 * between emails (FRONTEND.md section 6). The email holds a link to /verify-email/:key.
 */
export function CheckInbox({ signupDetails }: Props) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const cooldown = useResendCooldown();

  const resend = useMutation({
    mutationFn: () => resendVerificationEmail(signupDetails.email, signupDetails.password),
    onSuccess: async (result) => {
      cooldown.restart();
      if (result === "logged_in") {
        // The email was verified in the meantime, so this logged the player in. SignupPage
        // sends them on as soon as the server says who is logged in.
        await queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
        return;
      }
      if (result === "needs_two_factor") {
        await navigate("/login/2fa");
      }
    },
  });

  let resendLabel = "Resend email";
  if (resend.isPending) {
    resendLabel = "Sending...";
  } else if (cooldown.secondsLeft > 0) {
    resendLabel = `Resend email in ${formatMinutesAndSeconds(cooldown.secondsLeft)}`;
  }

  const hasSentNewLink = resend.data === "needs_email_verification";

  return (
    <section className="mx-auto max-w-md space-y-8">
      <div className="space-y-4">
        <p className="mono-label text-ink-faint">Almost there</p>
        <h1>Check your inbox!</h1>
      </div>

      <Card className="space-y-6">
        <p className="text-ink-soft">
          We sent a link to verify your email to{" "}
          <span className="font-medium text-ink">{signupDetails.email}</span>. Open it, then log in.
        </p>

        {hasSentNewLink && <Notice tone="info">We sent a new link. It can take a minute to arrive.</Notice>}
        {resend.error && <Notice tone="error">{describeLoginError(resend.error)}</Notice>}

        <Button
          variant="secondary"
          className="w-full"
          disabled={resend.isPending || cooldown.secondsLeft > 0}
          onClick={() => resend.mutate()}
        >
          {resendLabel}
        </Button>
      </Card>

      <p className="text-ink-soft">
        Already verified? <TextLink to="/login">Log in</TextLink>
      </p>
    </section>
  );
}

/** 125 seconds as "2:05". */
function formatMinutesAndSeconds(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

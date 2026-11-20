import { useEffect, useState } from "react";

// allauth sends at most one verification email per address every 3 minutes
// (EMAIL_CONFIRMATION_COOLDOWN, left at its default). A resend before that sends nothing,
// so the button waits as long.
export const RESEND_COOLDOWN_SECONDS = 180;

const MS_PER_SECOND = 1000;

type ResendCooldown = {
  /** Whole seconds until the next resend can send an email. 0 when it can. */
  secondsLeft: number;
  /** Start waiting again, right after an email was sent. */
  restart: () => void;
};

/**
 * The wait before "Resend email" works again. It starts right away, because an email was just
 * sent when the "check your inbox" screen shows.
 */
export function useResendCooldown(): ResendCooldown {
  const [endsAtMs, setEndsAtMs] = useState(() => Date.now() + RESEND_COOLDOWN_SECONDS * MS_PER_SECOND);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isWaiting = nowMs < endsAtMs;

  useEffect(() => {
    if (!isWaiting) {
      return;
    }
    // Tick once a second for the countdown on the button, and stop when it reaches 0.
    const timer = window.setInterval(() => setNowMs(Date.now()), MS_PER_SECOND);
    return () => window.clearInterval(timer);
  }, [isWaiting]);

  function restart() {
    const restartedAtMs = Date.now();
    setNowMs(restartedAtMs);
    setEndsAtMs(restartedAtMs + RESEND_COOLDOWN_SECONDS * MS_PER_SECOND);
  }

  const msLeft = Math.max(0, endsAtMs - nowMs);
  return { secondsLeft: Math.ceil(msLeft / MS_PER_SECOND), restart };
}

import { useIsFetching } from "@tanstack/react-query";
import { useEffect, useState } from "react";

// A normal answer takes well under a second. The free backend sleeps after 15 minutes idle and
// takes 30 seconds or more to wake up (FRONTEND.md section 14), so anything slower than this is
// most likely the server waking up.
export const SLOW_REQUEST_MILLISECONDS = 3000;

/**
 * True while the app has been waiting for the server for longer than a normal answer takes.
 * Only page data (queries) counts: actions like logging in are slow on purpose (password hashing).
 */
export function useIsServerSlow(): boolean {
  const waitingRequestCount = useIsFetching();
  const isWaiting = waitingRequestCount > 0;
  const [hasWaitedTooLong, setHasWaitedTooLong] = useState(false);

  useEffect(() => {
    if (!isWaiting) {
      return;
    }

    const timer = window.setTimeout(() => setHasWaitedTooLong(true), SLOW_REQUEST_MILLISECONDS);
    return () => {
      window.clearTimeout(timer);
      setHasWaitedTooLong(false);
    };
  }, [isWaiting]);

  return isWaiting && hasWaitedTooLong;
}

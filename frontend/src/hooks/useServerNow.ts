import { useEffect, useState } from "react";

const ONE_SECOND_MILLISECONDS = 1000;

/**
 * The server's current time in milliseconds, ticking once a second. Countdowns use it instead of
 * the browser's clock, which can be wrong by minutes (FRONTEND.md section 9).
 *
 * The browser's clock is corrected by how far it was from the server when the answer arrived:
 * `serverTime` is the answer's `server_time`, and `receivedAtMilliseconds` is when the browser got
 * it (TanStack Query's `dataUpdatedAt`).
 */
export function useServerNow(serverTime: string, receivedAtMilliseconds: number): number {
  const browserNow = useTickingBrowserNow();
  const clockDifferenceMilliseconds = Date.parse(serverTime) - receivedAtMilliseconds;
  return browserNow + clockDifferenceMilliseconds;
}

function useTickingBrowserNow(): number {
  const [browserNow, setBrowserNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setBrowserNow(Date.now()), ONE_SECOND_MILLISECONDS);
    return () => window.clearInterval(timer);
  }, []);

  return browserNow;
}

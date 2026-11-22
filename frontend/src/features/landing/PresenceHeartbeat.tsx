import { useQuery } from "@tanstack/react-query";

import { sayIAmOnline } from "../../api/me";
import { useMe } from "../../hooks/useMe";

const PRESENCE_QUERY_KEY = ["presence"];
// The server counts a player online for 2 minutes after the last "I'm here" (BACKEND.md
// section 4, "Landing"), so 45 seconds keeps an open page counted even if one goes missing.
const PRESENCE_INTERVAL_MILLISECONDS = 45_000;

/**
 * While a logged-in player has Oinkcast open, say "I'm here" every 45 seconds, so the landing
 * page's world map counts them online. TanStack Query pauses the interval while the tab is
 * hidden, and says it again when the player comes back to the tab.
 *
 * A component that draws nothing, placed once in AppLayout: each answer only re-renders this,
 * not the whole page.
 */
export function PresenceHeartbeat() {
  const me = useMe();
  // The server only takes it from players who finished the welcome step.
  const canSayIAmOnline = me.data != null && !me.data.onboarding.needs_onboarding;

  useQuery({
    queryKey: PRESENCE_QUERY_KEY,
    queryFn: sayIAmOnline,
    enabled: canSayIAmOnline,
    refetchInterval: PRESENCE_INTERVAL_MILLISECONDS,
    // Coming back to the tab within this time doesn't send another one.
    staleTime: PRESENCE_INTERVAL_MILLISECONDS,
    // A missed heartbeat is fine: the next one comes soon.
    retry: false,
  });

  return null;
}

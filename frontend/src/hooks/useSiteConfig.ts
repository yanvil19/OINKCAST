import { useQuery } from "@tanstack/react-query";

import { fetchSiteConfig } from "../api/siteConfig";

export const SITE_CONFIG_QUERY_KEY = ["site-config"];
// Admins rarely change these settings, so there's no need to ask again on every page.
const SITE_CONFIG_FRESH_FOR_MILLISECONDS = 5 * 60 * 1000;
// While maintenance mode is on, ask every minute, so the banner goes away soon after it ends.
const MAINTENANCE_RECHECK_MILLISECONDS = 60 * 1000;

/** Public site settings: login providers, minimum age, limits for forms (GET /api/config). */
export function useSiteConfig() {
  return useQuery({
    queryKey: SITE_CONFIG_QUERY_KEY,
    queryFn: fetchSiteConfig,
    staleTime: SITE_CONFIG_FRESH_FOR_MILLISECONDS,
    refetchInterval: (query) => {
      if (query.state.data?.maintenance_mode) {
        return MAINTENANCE_RECHECK_MILLISECONDS;
      }
      return false;
    },
  });
}

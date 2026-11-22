import { type DefaultOptions, MutationCache, QueryClient } from "@tanstack/react-query";

import { ApiError } from "./api/client";
import { SITE_CONFIG_QUERY_KEY } from "./hooks/useSiteConfig";

/**
 * The server-data cache (TanStack Query) for the whole app. Tests make theirs here too, so
 * they behave like the real app.
 */
export function createQueryClient(defaultOptions?: DefaultOptions): QueryClient {
  const queryClient = new QueryClient({
    defaultOptions,
    mutationCache: new MutationCache({
      onError: (error) => {
        // The server paused this action, so the Super Admin just turned maintenance mode on
        // (BACKEND.md section 5). Ask for the site settings again to show the banner right away.
        if (error instanceof ApiError && error.code === "maintenance_mode") {
          void queryClient.invalidateQueries({ queryKey: SITE_CONFIG_QUERY_KEY });
        }
      },
    }),
  });
  return queryClient;
}

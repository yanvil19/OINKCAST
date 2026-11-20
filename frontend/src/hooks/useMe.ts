import { useQuery } from "@tanstack/react-query";

import { fetchMe } from "../api/me";

export const ME_QUERY_KEY = ["me"];

/** The logged-in player (`data` is null when logged out), shared by every page through the query cache. */
export function useMe() {
  return useQuery({ queryKey: ME_QUERY_KEY, queryFn: fetchMe });
}

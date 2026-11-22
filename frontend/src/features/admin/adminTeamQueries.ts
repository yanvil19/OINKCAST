import { useInfiniteQuery } from "@tanstack/react-query";

import { fetchAdminTeam } from "../../api/adminTeam";
import { nextPageNumber } from "../../api/pagination";

export const ADMIN_TEAM_QUERY_KEY = ["admin-team"];

/** The Super Admin and every Oinkcast Admin, one page at a time ("Show more"). */
export function useAdminTeam() {
  return useInfiniteQuery({
    queryKey: ADMIN_TEAM_QUERY_KEY,
    queryFn: ({ pageParam }) => fetchAdminTeam(pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPageNumber,
  });
}

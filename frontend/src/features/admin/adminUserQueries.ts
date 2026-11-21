import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { fetchAdminUser, fetchAdminUsers, type UserFilter } from "../../api/adminUsers";
import { nextPageNumber } from "../../api/pagination";

/**
 * Query keys for the admin's user pages. Everything starts with "admin-users", so an action on
 * one user can refresh the lists and that user's page at once.
 */
export const ADMIN_USERS_QUERY_KEY = ["admin-users"];

export function adminUserQueryKey(userId: number) {
  return [...ADMIN_USERS_QUERY_KEY, "user", userId];
}

/** Users matching the search and filter, newest first, one page at a time ("Show more"). */
export function useAdminUsers(search: string, filter: UserFilter | null) {
  return useInfiniteQuery({
    queryKey: [...ADMIN_USERS_QUERY_KEY, "list", search, filter],
    queryFn: ({ pageParam }) => fetchAdminUsers(pageParam, { search, filter }),
    initialPageParam: 1,
    getNextPageParam: nextPageNumber,
  });
}

export function useAdminUser(userId: number) {
  return useQuery({ queryKey: adminUserQueryKey(userId), queryFn: () => fetchAdminUser(userId) });
}

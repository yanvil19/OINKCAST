import { useQuery } from "@tanstack/react-query";

import { fetchAdminUser, fetchAdminUsers, type UserFilter } from "../../api/adminUsers";
import { usePagedQuery } from "../../hooks/usePagedQuery";

/**
 * Query keys for the admin's user pages. Everything starts with "admin-users", so an action on
 * one user can refresh the lists and that user's page at once.
 */
export const ADMIN_USERS_QUERY_KEY = ["admin-users"];

export function adminUserQueryKey(userId: number) {
  return [...ADMIN_USERS_QUERY_KEY, "user", userId];
}

/** One page of the users matching the search and filter, newest first. */
export function useAdminUsers(search: string, filter: UserFilter | null, page: number) {
  return usePagedQuery({
    listKey: [...ADMIN_USERS_QUERY_KEY, "list", search, filter],
    page,
    fetchPage: (pageToFetch) => fetchAdminUsers(pageToFetch, { search, filter }),
  });
}

export function useAdminUser(userId: number) {
  return useQuery({ queryKey: adminUserQueryKey(userId), queryFn: () => fetchAdminUser(userId) });
}

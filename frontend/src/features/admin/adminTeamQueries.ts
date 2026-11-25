import { fetchAdminTeam } from "../../api/adminTeam";
import { usePagedQuery } from "../../hooks/usePagedQuery";

export const ADMIN_TEAM_QUERY_KEY = ["admin-team"];

/** One page of the Super Admin and every Oinkcast Admin. */
export function useAdminTeam(page: number) {
  return usePagedQuery({ listKey: ADMIN_TEAM_QUERY_KEY, page, fetchPage: fetchAdminTeam });
}

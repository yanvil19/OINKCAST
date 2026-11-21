import { useQuery } from "@tanstack/react-query";

import { fetchAdminSettings } from "../../api/adminSettings";

export const ADMIN_SETTINGS_QUERY_KEY = ["admin-settings"];

/** The system settings as the admin dashboard shows them (GET /api/admin/settings). */
export function useAdminSettings() {
  return useQuery({ queryKey: ADMIN_SETTINGS_QUERY_KEY, queryFn: fetchAdminSettings });
}

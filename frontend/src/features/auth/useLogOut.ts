import { hashKey, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";

import { logOut } from "../../api/auth";
import { ME_QUERY_KEY } from "../../hooks/useMe";

/**
 * Log out (FRONTEND.md section 5), for the "Log out" buttons on the profile page and in the
 * welcome step. It ends on the login page, and the page forgets everything saved for the old player.
 */
export function useLogOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const logout = useMutation({
    mutationFn: logOut,
    onSuccess: async () => {
      // Say nobody is logged in first: every open page updates, and the login page
      // doesn't send the player back home.
      queryClient.setQueryData(ME_QUERY_KEY, null);

      // Forget everything else saved for the old player (rooms, piggy bank...). Keep the
      // "me" entry itself: open pages stop hearing about logins if it's thrown away.
      const meQueryHash = hashKey(ME_QUERY_KEY);
      queryClient.removeQueries({ predicate: (query) => query.queryHash !== meQueryHash });

      // "replace" so Back doesn't return to a page of the old player.
      await navigate("/login", { replace: true });
    },
  });

  // The only sign that it failed: the button offers to try again.
  let label = "Log out";
  if (logout.isError) {
    label = "Retry log out";
  }

  return {
    logOut: () => logout.mutate(),
    isLoggingOut: logout.isPending,
    label,
  };
}

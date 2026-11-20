import { Navigate, Outlet } from "react-router";

import { useMe } from "../../hooks/useMe";

/**
 * Wraps the protected pages: visitors who aren't logged in go to /login (FRONTEND.md section 5).
 * Only a convenience: the server checks the login on every request.
 */
export function RequireLogin() {
  const me = useMe();

  // Still asking the server who is logged in.
  if (me.isPending) {
    return null;
  }

  if (!me.data) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

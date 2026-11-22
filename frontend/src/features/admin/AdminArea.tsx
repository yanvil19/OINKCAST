import { Outlet } from "react-router";

import { Badge } from "../../components/Badge";
import { ButtonLink } from "../../components/Button";
import { useMe } from "../../hooks/useMe";
import { NotFoundPage } from "../../pages/NotFoundPage";
import { AdminMenu } from "./AdminMenu";
import { OpenAdminArea } from "./OpenAdminArea";

/**
 * The frame around every admin page at /admin/... (FRONTEND.md section 20): the "Admin" badge,
 * the side menu, and the page. RequireLogin has already sent visitors to /login.
 *
 * These checks only decide what to show. The admin API checks the role and 2FA on the server
 * for every request (SECURITY.md section 22).
 */
export function AdminArea() {
  const me = useMe();

  if (!me.data) {
    return null;
  }

  // Players see the normal not-found page, the same way the admin API answers them with 404.
  if (!me.data.is_admin) {
    return <NotFoundPage />;
  }

  // Admins need 2FA, and a session that logged in with it (the admin API's `admin_2fa_required`).
  if (!me.data.has_two_factor) {
    return <TwoFactorNeeded />;
  }
  if (!me.data.admin_session_ready) {
    return <OpenAdminArea />;
  }

  return (
    <div className="space-y-6">
      {/* Always at the top, so admins know they're in the admin area (STYLES.md section 17). */}
      <Badge>Admin</Badge>
      <div className="grid gap-6 md:grid-cols-[12rem_1fr]">
        <AdminMenu isSuperAdmin={me.data.is_super_admin} />
        {/* min-w-0 lets wide content (tables) scroll inside the page instead of stretching it. */}
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

function TwoFactorNeeded() {
  return (
    <section className="max-w-md space-y-4">
      <Badge>Admin</Badge>
      <h1>Set up 2FA first</h1>
      <p className="text-ink-soft">Set up 2FA and log in with it to use the admin area.</p>
      <div className="pt-2">
        <ButtonLink to="/settings/security">Set up 2FA</ButtonLink>
      </div>
    </section>
  );
}

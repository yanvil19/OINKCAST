import { Navigate } from "react-router";

import { Badge } from "../../components/Badge";
import { useMe } from "../../hooks/useMe";
import { NotFoundPage } from "../../pages/NotFoundPage";

/**
 * The Oinkcast Admin dashboard at /admin (FRONTEND.md section 20). For now only a welcome
 * section; metrics, users and moderation come later.
 *
 * This check only decides what to show. The admin API checks the role and 2FA on the server
 * for every request (SECURITY.md section 22).
 */
export function AdminDashboardPage() {
  const me = useMe();

  if (me.isPending) {
    return null;
  }

  // Visitors log in first, like on every protected page.
  if (!me.data) {
    return <Navigate to="/login" replace />;
  }

  // Players see the normal not-found page, the same way the admin API answers them with 404.
  if (!me.data.is_admin) {
    return <NotFoundPage />;
  }

  let roleName = "Oinkcast Admin";
  if (me.data.is_super_admin) {
    roleName = "Super Admin";
  }

  return (
    <section className="space-y-4">
      {/* Always at the top, so admins know they're in the admin area (STYLES.md section 17). */}
      <Badge>Admin</Badge>
      <p className="mono-label text-ink-faint">{roleName}</p>
      <h1>Welcome, {me.data.username}</h1>
      <p className="max-w-prose text-ink-soft">
        This is the admin dashboard. Metrics, users, moderation and system settings will show up here.
      </p>
      {me.data.is_super_admin && (
        <p className="max-w-prose text-ink-soft">As the Super Admin, you can also add or remove admins.</p>
      )}
    </section>
  );
}

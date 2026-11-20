import { Badge } from "../../components/Badge";
import { ButtonLink } from "../../components/Button";
import { useMe } from "../../hooks/useMe";
import { NotFoundPage } from "../../pages/NotFoundPage";
import { OpenAdminArea } from "./OpenAdminArea";

/**
 * The Oinkcast Admin dashboard at /admin (FRONTEND.md section 20). For now only a welcome
 * section; metrics, users and moderation come later. RequireLogin has already sent visitors
 * to /login.
 *
 * These checks only decide what to show. The admin API checks the role and 2FA on the server
 * for every request (SECURITY.md section 22).
 */
export function AdminDashboardPage() {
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

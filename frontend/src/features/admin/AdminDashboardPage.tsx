import { TextLink } from "../../components/TextLink";
import { useMe } from "../../hooks/useMe";

/**
 * The Oinkcast Admin dashboard home at /admin (FRONTEND.md section 20). For now only a welcome
 * section; metrics, users and moderation come later. AdminArea has already checked that this
 * is an admin with a 2FA session.
 */
export function AdminDashboardPage() {
  const me = useMe();

  if (!me.data) {
    return null;
  }

  let roleName = "Oinkcast Admin";
  if (me.data.is_super_admin) {
    roleName = "Super Admin";
  }

  return (
    <section className="space-y-4">
      <p className="mono-label text-ink-faint">{roleName}</p>
      <h1>Welcome, {me.data.username}</h1>
      <p className="max-w-prose text-ink-soft">
        This is the admin dashboard. Metrics, users and moderation will show up here.
      </p>
      <SettingsNote isSuperAdmin={me.data.is_super_admin} />
    </section>
  );
}

function SettingsNote({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  if (isSuperAdmin) {
    return (
      <p className="max-w-prose text-ink-soft">
        As the Super Admin, you can also change the <TextLink to="/admin/settings">system settings</TextLink>{" "}
        and add or remove admins.
      </p>
    );
  }

  return (
    <p className="max-w-prose text-ink-soft">
      You can see the <TextLink to="/admin/settings">system settings</TextLink>. Only the Super Admin can
      change them.
    </p>
  );
}

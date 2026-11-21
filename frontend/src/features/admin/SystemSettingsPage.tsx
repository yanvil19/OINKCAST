import type { AdminSettings } from "../../api/adminSettings";
import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { Button } from "../../components/Button";
import { Notice } from "../../components/Notice";
import { useMe } from "../../hooks/useMe";
import { SystemSettingsForm } from "./SystemSettingsForm";
import { SystemSettingsList } from "./SystemSettingsList";
import { useAdminSettings } from "./useAdminSettings";

const LAST_CHANGE_DATE_FORMAT = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

/**
 * /admin/settings (FRONTEND.md section 20): the limits and switches the whole site uses.
 * The Super Admin changes them; Oinkcast Admins can only read them (SECURITY.md section 4).
 * AdminArea has already checked that this is an admin with a 2FA session.
 */
export function SystemSettingsPage() {
  const me = useMe();
  const adminSettings = useAdminSettings();

  if (!me.data) {
    return null;
  }

  return (
    <section className="max-w-2xl space-y-6">
      <div className="space-y-2">
        <h1>System settings</h1>
        {adminSettings.data && (
          <p className="text-sm text-ink-soft">{describeLastChange(adminSettings.data)}</p>
        )}
      </div>

      <SettingsContent me={me.data} />
    </section>
  );
}

/** The form for the Super Admin, the values to read for other admins. */
function SettingsContent({ me }: { me: Me }) {
  const adminSettings = useAdminSettings();

  if (adminSettings.isPending) {
    return <p className="text-ink-soft">Loading settings...</p>;
  }

  if (adminSettings.isError) {
    return (
      <div className="space-y-4">
        <Notice tone="error">{describeApiError(adminSettings.error)}</Notice>
        <Button onClick={() => void adminSettings.refetch()}>Try again</Button>
      </div>
    );
  }

  if (!me.is_super_admin) {
    return (
      <>
        <Notice tone="info">Only the Super Admin can change these settings.</Notice>
        <SystemSettingsList settings={adminSettings.data} />
      </>
    );
  }

  return <SystemSettingsForm settings={adminSettings.data} me={me} />;
}

/** "Last changed by test_superadmin on Nov 21, 2026, 1:50 PM." */
function describeLastChange(settings: AdminSettings): string {
  if (settings.updated_by === null) {
    return "Nobody has changed these yet. They're the starting values.";
  }
  const changedAt = LAST_CHANGE_DATE_FORMAT.format(new Date(settings.updated_at));
  return `Last changed by ${settings.updated_by.username} on ${changedAt}.`;
}

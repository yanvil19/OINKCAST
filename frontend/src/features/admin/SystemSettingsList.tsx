import type { AdminSettings } from "../../api/adminSettings";
import { Card } from "../../components/Card";
import { describeSettingValue, SETTING_GROUPS } from "./systemSettingFields";

type Props = {
  settings: AdminSettings;
};

/** The system settings to read, without a form: what Oinkcast Admins see (only the Super Admin changes them). */
export function SystemSettingsList({ settings }: Props) {
  return (
    <div className="space-y-6">
      {SETTING_GROUPS.map((group) => (
        <Card key={group.heading}>
          <h2 className="text-xl">{group.heading}</h2>
          <dl className="mt-4 divide-y divide-line">
            {group.fields.map((field) => (
              <div
                key={field.name}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-6"
              >
                <dt className="text-ink-soft">{field.label}</dt>
                <dd className="font-medium break-words text-ink sm:text-right">
                  {describeSettingValue(field, settings.values)}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      ))}
    </div>
  );
}

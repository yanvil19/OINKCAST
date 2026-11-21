import type { AdminSettings, SettingChanges } from "../../api/adminSettings";
import { describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Notice } from "../../components/Notice";
import {
  ADMIN_TABLE_BODY_CLASSES,
  ADMIN_TABLE_CELL_CLASSES,
  ADMIN_TABLE_FRAME_CLASSES,
  ADMIN_TABLE_HEADER_CELL_CLASSES,
} from "./adminTableStyles";
import { changedSettingNames } from "./settingsDraft";
import { describeSettingValue, findSettingField } from "./systemSettingFields";

type Props = {
  settings: AdminSettings;
  changes: SettingChanges;
  isSaving: boolean;
  saveError: Error | null;
  onSave: () => void;
  onBack: () => void;
};

/** The confirm step before saving: every changed setting with its value now and its new value. */
export function SettingsReview({ settings, changes, isSaving, saveError, onSave, onBack }: Props) {
  const valuesAfterSaving = { ...settings.values, ...changes };

  return (
    <Card className="space-y-6">
      <h2 className="text-xl">Check your changes</h2>
      <p className="text-ink-soft">
        They apply to new actions from the moment you save. Past picks and rewards stay the same.
      </p>

      <div className={ADMIN_TABLE_FRAME_CLASSES}>
        <table className="w-full text-left">
          <thead className="bg-surface">
            <tr>
              <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
                Setting
              </th>
              <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
                Now
              </th>
              <th scope="col" className={ADMIN_TABLE_HEADER_CELL_CLASSES}>
                New
              </th>
            </tr>
          </thead>
          <tbody className={ADMIN_TABLE_BODY_CLASSES}>
            {changedSettingNames(changes).map((name) => {
              const field = findSettingField(name);
              return (
                <tr key={name}>
                  <th scope="row" className={`${ADMIN_TABLE_CELL_CLASSES} font-normal`}>
                    {field.label}
                  </th>
                  <td className={`${ADMIN_TABLE_CELL_CLASSES} text-ink-soft`}>
                    {describeSettingValue(field, settings.values)}
                  </td>
                  <td className={`${ADMIN_TABLE_CELL_CLASSES} font-medium`}>
                    {describeSettingValue(field, valuesAfterSaving)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {saveError && <Notice tone="error">{describeApiError(saveError)}</Notice>}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button className="sm:flex-1" onClick={onSave} disabled={isSaving}>
          {isSaving ? "Saving..." : "Save changes"}
        </Button>
        <Button variant="secondary" className="sm:flex-1" onClick={onBack} disabled={isSaving}>
          Back to editing
        </Button>
      </div>
    </Card>
  );
}

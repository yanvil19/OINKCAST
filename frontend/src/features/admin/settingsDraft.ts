import type {
  AdminSettings,
  NumberSettingName,
  SettingChanges,
  SettingName,
  SwitchSettingName,
  SystemSettingValues,
  TextSettingName,
} from "../../api/adminSettings";
import { SETTING_GROUPS } from "./systemSettingFields";

/**
 * The settings form while the Super Admin edits it. Number fields stay text until they're
 * checked, so a half-typed or empty field doesn't turn into a number by accident.
 */
export type SettingsDraft = Record<NumberSettingName, string> &
  Record<SwitchSettingName, boolean> &
  Record<TextSettingName, string>;

/** Change one field of the form. */
export type UpdateDraft = <Name extends keyof SettingsDraft>(name: Name, value: SettingsDraft[Name]) => void;

/** What the form says: either problems to fix, or the settings that changed (maybe none). */
export type DraftCheck = { problems: string[]; changes: SettingChanges };

const WHOLE_NUMBER_PATTERN = /^\d+$/;

/** True for "80", false for "", "8.5", "-3" or "1e3". */
export function isWholeNumber(typedValue: string): boolean {
  return WHOLE_NUMBER_PATTERN.test(typedValue);
}

/** The form filled in with the saved settings. */
export function draftFromValues(values: SystemSettingValues): SettingsDraft {
  return {
    ...values,
    daily_gift_coins: String(values.daily_gift_coins),
    welcome_coins: String(values.welcome_coins),
    max_coins_per_pick: String(values.max_coins_per_pick),
    new_account_days: String(values.new_account_days),
    new_account_max_coins_per_pick: String(values.new_account_max_coins_per_pick),
    max_owned_rooms: String(values.max_owned_rooms),
    free_room_member_limit: String(values.free_room_member_limit),
    prediction_timer_min_seconds: String(values.prediction_timer_min_seconds),
    prediction_timer_max_seconds: String(values.prediction_timer_max_seconds),
    overdue_refund_days: String(values.overdue_refund_days),
    ai_helper_daily_limit: String(values.ai_helper_daily_limit),
    minimum_age: String(values.minimum_age),
  };
}

/**
 * Check every field against the server's ranges and list the settings that changed. This is
 * only so the form can say what's wrong before saving: the server checks everything again,
 * including rules that compare two settings.
 */
export function checkDraft(draft: SettingsDraft, settings: AdminSettings): DraftCheck {
  const problems: string[] = [];
  const changes: SettingChanges = {};

  for (const group of SETTING_GROUPS) {
    for (const field of group.fields) {
      if (field.kind === "number") {
        const [lowest, highest] = settings.ranges[field.name];
        const typedValue = draft[field.name].trim();
        const amount = Number(typedValue);
        const isInRange = isWholeNumber(typedValue) && amount >= lowest && amount <= highest;
        if (!isInRange) {
          problems.push(
            `${field.label} must be a whole number from ${lowest.toLocaleString("en")} to ${highest.toLocaleString("en")}.`,
          );
          continue;
        }
        addIfChanged(changes, settings.values, field.name, amount);
        continue;
      }

      if (field.kind === "text") {
        const maxLength = settings.maintenance_message_max_length;
        const text = draft[field.name].trim();
        if (text.length > maxLength) {
          problems.push(`${field.label} can be at most ${maxLength} characters.`);
          continue;
        }
        addIfChanged(changes, settings.values, field.name, text);
        continue;
      }

      addIfChanged(changes, settings.values, field.name, draft[field.name]);
    }
  }

  return { problems, changes };
}

/** The names of the changed settings, in the order the form shows them. */
export function changedSettingNames(changes: SettingChanges): SettingName[] {
  const names: SettingName[] = [];
  for (const group of SETTING_GROUPS) {
    for (const field of group.fields) {
      if (field.name in changes) {
        names.push(field.name);
      }
    }
  }
  return names;
}

function addIfChanged<Name extends SettingName>(
  changes: SettingChanges,
  savedValues: SystemSettingValues,
  name: Name,
  newValue: SystemSettingValues[Name],
): void {
  if (savedValues[name] !== newValue) {
    changes[name] = newValue;
  }
}

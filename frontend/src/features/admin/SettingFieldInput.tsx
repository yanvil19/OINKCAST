import { useId } from "react";

import type { AdminSettings } from "../../api/adminSettings";
import { Checkbox } from "../../components/Checkbox";
import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { isWholeNumber, type SettingsDraft, type UpdateDraft } from "./settingsDraft";
import { describeAmount, type NumberSettingField, type SettingField } from "./systemSettingFields";

const DESCRIPTION_CLASSES = "text-sm text-ink-soft";
// Under 1 minute, "That's 45 seconds." would only repeat the number.
const SHORTEST_TIMER_WORTH_DESCRIBING = 60;

type Props = {
  field: SettingField;
  draft: SettingsDraft;
  settings: AdminSettings;
  onChange: UpdateDraft;
};

/** One setting in the settings form: a number, a switch or a text field, with what it does under it. */
export function SettingFieldInput({ field, draft, settings, onChange }: Props) {
  const descriptionId = useId();

  if (field.kind === "switch") {
    const isOn = draft[field.name];
    return (
      <div className="space-y-2">
        <Checkbox
          label={field.label}
          checked={isOn}
          onChange={(event) => onChange(field.name, event.target.checked)}
          aria-describedby={descriptionId}
        />
        {/* pl-8 lines the text up with the label: a 20px box plus a 12px gap. */}
        <p id={descriptionId} className={`pl-8 ${DESCRIPTION_CLASSES}`}>
          {field.description}
        </p>
        {!isOn && field.offNotice && <Notice tone="info">{field.offNotice}</Notice>}
      </div>
    );
  }

  if (field.kind === "text") {
    const maxLength = settings.maintenance_message_max_length;
    return (
      <div className="space-y-2">
        <TextInput
          label={field.label}
          type="text"
          name={field.name}
          maxLength={maxLength}
          value={draft[field.name]}
          onChange={(event) => onChange(field.name, event.target.value)}
          aria-describedby={descriptionId}
        />
        <p id={descriptionId} className={DESCRIPTION_CLASSES}>
          {field.description} Up to {maxLength} characters.
        </p>
      </div>
    );
  }

  const [lowest, highest] = settings.ranges[field.name];
  return (
    <div className="space-y-2">
      <TextInput
        label={field.label}
        type="number"
        inputMode="numeric"
        name={field.name}
        min={lowest}
        max={highest}
        step={1}
        required
        value={draft[field.name]}
        onChange={(event) => onChange(field.name, event.target.value)}
        aria-describedby={descriptionId}
      />
      <p id={descriptionId} className={DESCRIPTION_CLASSES}>
        {field.description} From {lowest.toLocaleString("en")} to {highest.toLocaleString("en")}.
        {describeTypedTimer(field, draft[field.name])}
      </p>
    </div>
  );
}

/** For timers typed in seconds: " That's 7 days." Nothing for other fields or unfinished numbers. */
function describeTypedTimer(field: NumberSettingField, typedValue: string): string {
  if (field.unit !== "seconds" || !isWholeNumber(typedValue)) {
    return "";
  }
  const seconds = Number(typedValue);
  if (seconds < SHORTEST_TIMER_WORTH_DESCRIBING) {
    return "";
  }
  return ` That's ${describeAmount(seconds, "seconds")}.`;
}

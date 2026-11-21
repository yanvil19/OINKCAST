import { useId, type ComponentProps, type ReactNode } from "react";

import { FIELD_LABEL_CLASSES } from "./fieldStyles";
import { joinClassNames } from "./joinClassNames";

// No `placeholder`: the label is the placeholder (see below).
type Props = Omit<ComponentProps<"input">, "id" | "placeholder"> & {
  label: string;
  /** A small icon shown before the label, e.g. <MailIcon />. Dense forms (admin settings) leave it out. */
  icon?: ReactNode;
};

// Ink Faint border: Line is too faint to show where a field is (STYLES.md section 3).
// text-base (16px) also stops phones from zooming in when the field is tapped.
const INPUT_CLASSES =
  "peer block h-12 w-full rounded-lg border border-ink-faint bg-page px-3 text-base text-ink";

/**
 * A text field whose icon and label start inside it like a placeholder, then slide up onto
 * the top border together when the player focuses the field or types. The label stays linked
 * to the field for screen readers.
 */
export function TextInput({ label, icon, className, ...inputProps }: Props) {
  const inputId = useId();

  return (
    <div className="relative">
      {/* A blank placeholder lets CSS tell when the field is empty (:placeholder-shown).
          The label comes after the input so the `peer-` styles can see the input's state. */}
      <input
        id={inputId}
        placeholder=" "
        className={joinClassNames(INPUT_CLASSES, className)}
        {...inputProps}
      />
      <label htmlFor={inputId} className={FIELD_LABEL_CLASSES}>
        {icon}
        {label}
      </label>
    </div>
  );
}

import { useId, type ComponentProps, type ReactNode } from "react";

import { FIELD_CONTROL_CLASSES, FIELD_LABEL_CLASSES, FIELD_WRAPPER_CLASSES } from "./fieldStyles";
import { joinClassNames } from "./joinClassNames";

// No `placeholder`: the label is the placeholder (see below).
type Props = Omit<ComponentProps<"input">, "id" | "placeholder"> & {
  label: string;
  /** A small icon shown before the label, e.g. <MailIcon />. Dense forms (admin settings) leave it out. */
  icon?: ReactNode;
};

/**
 * A text field with an associated label and optional icon.
 */
export function TextInput({ label, icon, className, ...inputProps }: Props) {
  const inputId = useId();

  return (
    <div className={FIELD_WRAPPER_CLASSES}>
      {/* A blank placeholder lets CSS tell when the field is empty (:placeholder-shown).
          The label comes after the input so the `peer-` styles can see the input's state. */}
      <input
        id={inputId}
        placeholder=" "
        className={joinClassNames(`${FIELD_CONTROL_CLASSES} h-12 px-3`, className)}
        {...inputProps}
      />
      <label htmlFor={inputId} className={FIELD_LABEL_CLASSES}>
        {icon}
        {label}
      </label>
    </div>
  );
}

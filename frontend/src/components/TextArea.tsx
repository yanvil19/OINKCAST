import { useId, type ComponentProps } from "react";

import { FIELD_CONTROL_CLASSES, FIELD_LABEL_CLASSES, FIELD_WRAPPER_CLASSES } from "./fieldStyles";
import { joinClassNames } from "./joinClassNames";

// No `placeholder`: the label is the placeholder, like in TextInput.
type Props = Omit<ComponentProps<"textarea">, "id" | "placeholder"> & {
  label: string;
};

/** A text box for a few lines, such as a prediction's result rules. */
export function TextArea({ label, className, ...textAreaProps }: Props) {
  const textAreaId = useId();

  return (
    <div className={FIELD_WRAPPER_CLASSES}>
      <textarea
        id={textAreaId}
        placeholder=" "
        className={joinClassNames(`${FIELD_CONTROL_CLASSES} min-h-24 resize-y px-3 pt-3 pb-2`, className)}
        {...textAreaProps}
      />
      <label htmlFor={textAreaId} className={FIELD_LABEL_CLASSES}>
        {label}
      </label>
    </div>
  );
}

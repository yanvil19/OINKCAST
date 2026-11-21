import { useId, type ComponentProps } from "react";

import { FIELD_LABEL_CLASSES } from "./fieldStyles";
import { joinClassNames } from "./joinClassNames";

// No `placeholder`: the label is the placeholder, like in TextInput.
type Props = Omit<ComponentProps<"textarea">, "id" | "placeholder"> & {
  label: string;
};

// Same border and text as TextInput. pt-3 puts the first line where TextInput's text sits, so
// the label starts on it like a placeholder.
const TEXTAREA_CLASSES =
  "peer block min-h-24 w-full resize-y rounded-lg border border-ink-faint bg-page px-3 pt-3 pb-2 text-base text-ink";

/** A text box for a few lines (e.g. a prediction's result rules), with TextInput's sliding label. */
export function TextArea({ label, className, ...textAreaProps }: Props) {
  const textAreaId = useId();

  return (
    <div className="relative">
      <textarea
        id={textAreaId}
        placeholder=" "
        className={joinClassNames(TEXTAREA_CLASSES, className)}
        {...textAreaProps}
      />
      <label htmlFor={textAreaId} className={FIELD_LABEL_CLASSES}>
        {label}
      </label>
    </div>
  );
}

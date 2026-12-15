import { useId, type ComponentProps } from "react";

import { FIELD_CONTROL_CLASSES, FIELD_LABEL_CLASSES, FIELD_WRAPPER_CLASSES } from "./fieldStyles";
import { ChevronDownIcon } from "./Icons";
import { joinClassNames } from "./joinClassNames";

type Props = Omit<ComponentProps<"select">, "id"> & {
  label: string;
};

/** A drop-down list with the same look and label as TextInput (STYLES.md section 7). */
export function SelectField({ label, className, children, ...selectProps }: Props) {
  const selectId = useId();

  return (
    <div className={FIELD_WRAPPER_CLASSES}>
      <select
        id={selectId}
        className={joinClassNames(`${FIELD_CONTROL_CLASSES} h-12 pr-10 pl-3`, className)}
        {...selectProps}
      >
        {children}
      </select>
      <label htmlFor={selectId} className={FIELD_LABEL_CLASSES}>
        {label}
      </label>
      <span className="pointer-events-none absolute right-3 bottom-4 text-ink-faint">
        <ChevronDownIcon />
      </span>
    </div>
  );
}

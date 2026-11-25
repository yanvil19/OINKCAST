import { useId, type ComponentProps } from "react";

import { FIELD_LABEL_CLASSES } from "./fieldStyles";
import { ChevronDownIcon } from "./Icons";
import { joinClassNames } from "./joinClassNames";

type Props = Omit<ComponentProps<"select">, "id"> & {
  label: string;
};

// The same box as TextInput. A select always shows a choice, so its label always sits on the
// top border. `appearance-none` because Safari draws its own gray box over ours, so the arrow
// that shows which way it opens is ours too, and `pr-10` leaves room for it.
const SELECT_CLASSES =
  "peer block h-12 w-full appearance-none rounded-lg border border-ink-faint bg-page pr-10 pl-3 text-base text-ink";

/** A drop-down list with the same look and label as TextInput (STYLES.md section 7). */
export function SelectField({ label, className, children, ...selectProps }: Props) {
  const selectId = useId();

  return (
    <div className="relative">
      <select id={selectId} className={joinClassNames(SELECT_CLASSES, className)} {...selectProps}>
        {children}
      </select>
      <label htmlFor={selectId} className={FIELD_LABEL_CLASSES}>
        {label}
      </label>
      <span className="pointer-events-none absolute top-4 right-3 text-ink-faint">
        <ChevronDownIcon />
      </span>
    </div>
  );
}

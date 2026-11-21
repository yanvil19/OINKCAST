import { useId, type ComponentProps, type ReactNode } from "react";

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

// The icon and label sit on the field's top border by default: smaller, centered on the
// border line, with a Page background that hides the line behind them. They only sit inside
// the field at full size, like a placeholder, while the field is empty and not focused.
// They slide between the two in 200ms, or instantly for people who turn off animations.
//
// Measurements: the label is 24px tall at top-3 (12px), so its middle is the field's middle
// (24px). Moving it up 24px (-translate-y-6) puts its middle on the border.
const LABEL_CLASSES =
  "pointer-events-none absolute top-3 left-2 flex origin-left items-center gap-2 bg-page px-1 " +
  "text-base leading-6 text-ink-faint " +
  "-translate-y-6 scale-75 transition duration-200 ease-out motion-reduce:transition-none " +
  "peer-focus:text-ink " +
  "peer-[:placeholder-shown:not(:focus)]:translate-y-0 peer-[:placeholder-shown:not(:focus)]:scale-100";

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
      <label htmlFor={inputId} className={LABEL_CLASSES}>
        {icon}
        {label}
      </label>
    </div>
  );
}

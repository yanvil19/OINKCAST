import { useId, type ComponentProps, type ReactNode } from "react";

// No `type` (always a checkbox) and no `children`: the label goes in `label`. No `className`
// either: every checkbox looks the same.
type Props = Omit<ComponentProps<"input">, "id" | "type" | "children" | "className"> & {
  /** The text next to the box. It can hold links, e.g. to the Terms. */
  label: ReactNode;
};

/**
 * A checkbox with its label, e.g. "I'm at least 18 years old". The box is drawn in Ink by the
 * browser (`accent-ink`), so it follows the theme. Clicking the label ticks the box, except on a
 * link inside the label, which opens the link instead.
 */
export function Checkbox({ label, ...inputProps }: Props) {
  const checkboxId = useId();

  return (
    <div className="flex items-start gap-3">
      {/* mt-3 centers the 20px box on the label's first line (24px tall, 10px down). */}
      <input id={checkboxId} type="checkbox" className="mt-3 size-5 shrink-0 accent-ink" {...inputProps} />
      {/* py-2.5 makes the label at least 44px tall, so it's easy to tap (STYLES.md section 11). */}
      <label htmlFor={checkboxId} className="py-2.5 text-ink">
        {label}
      </label>
    </div>
  );
}

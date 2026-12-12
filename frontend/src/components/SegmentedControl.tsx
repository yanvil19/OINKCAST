import type { ReactNode } from "react";

import { joinClassNames } from "./joinClassNames";

export type SegmentOption<Value extends string> = {
  value: Value;
  label: string;
  accessibleLabel?: string;
  trailing?: ReactNode;
};

type Props<Value extends string> = {
  /** Names the group for screen readers, e.g. "Show predictions". */
  label: string;
  options: SegmentOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  className?: string;
};

/**
 * A row of buttons in a bordered group where one is chosen (like the theme toggle), e.g.
 * "Active" and "Past" predictions. The chosen one is Ink with Page text, and says so to screen
 * readers with `aria-pressed`.
 */
export function SegmentedControl<Value extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: Props<Value>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={joinClassNames("inline-flex rounded-lg border border-line bg-page p-1", className)}
    >
      {options.map((option) => {
        const isChosen = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-label={option.accessibleLabel}
            aria-pressed={isChosen}
            onClick={() => onChange(option.value)}
            className={joinClassNames(
              "min-h-11 flex-1 rounded-sm font-medium transition-colors",
              option.trailing
                ? "flex min-w-0 items-center justify-center gap-2 px-2 leading-none whitespace-nowrap sm:px-5"
                : "px-5",
              isChosen
                ? "text-page button-fill-ink"
                : "text-ink-soft button-hover-fill-surface hover:text-ink",
            )}
          >
            {option.label}
            {option.trailing}
          </button>
        );
      })}
    </div>
  );
}

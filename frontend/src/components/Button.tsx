import type { ComponentProps } from "react";

import { joinClassNames } from "./joinClassNames";

type ButtonVariant = "primary" | "secondary";

type Props = ComponentProps<"button"> & {
  variant?: ButtonVariant;
};

// Looks and states from STYLES.md section 7. `enabled:` keeps hover and press effects off
// disabled buttons, and the press shrink only plays when the player allows motion.
const BASE_CLASSES =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 font-medium transition " +
  "motion-safe:enabled:active:scale-95 disabled:cursor-not-allowed disabled:bg-surface disabled:text-ink-faint";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-ink text-page enabled:hover:bg-ink/85",
  secondary: "border border-ink-faint bg-page text-ink enabled:hover:bg-surface",
};

/**
 * The app's button. Primary for the main action on a screen, secondary for the others.
 * It's `type="button"` unless told otherwise, so it never submits a form by accident.
 */
export function Button({ variant = "primary", type = "button", className, ...buttonProps }: Props) {
  const classes = joinClassNames(BASE_CLASSES, VARIANT_CLASSES[variant], className);
  return <button type={type} className={classes} {...buttonProps} />;
}

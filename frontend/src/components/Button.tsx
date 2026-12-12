import type { ComponentProps } from "react";
import { Link, type LinkProps } from "react-router";

import { joinClassNames } from "./joinClassNames";

type ButtonVariant = "primary" | "secondary" | "success" | "danger";

// Looks and states from STYLES.md section 7.
const BASE_CLASSES =
  "pixel-button inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-6 font-medium motion-safe:transition-transform";

// The press shrink plays only when the button is enabled and the player allows motion.
const BUTTON_STATE_CLASSES =
  "motion-safe:enabled:active:scale-95 disabled:cursor-not-allowed disabled:button-fill-surface disabled:text-ink-faint";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "button-fill-ink text-page",
  secondary: "button-edge-ink-faint button-fill-page button-hover-fill-surface text-ink",
  success: "button-fill-mint text-on-pastel",
  danger: "button-fill-rose text-on-pastel",
};

const LINK_STATE_CLASSES = "motion-safe:active:scale-95";

type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
};

/**
 * The app's button. Primary for standard main actions, success for creating, starting, or
 * confirming a result, and danger for deleting or cancelling.
 * It's `type="button"` unless told otherwise, so it never submits a form by accident.
 */
export function Button({ variant = "primary", type = "button", className, ...buttonProps }: ButtonProps) {
  const classes = joinClassNames(BASE_CLASSES, BUTTON_STATE_CLASSES, VARIANT_CLASSES[variant], className);
  return <button type={type} className={classes} {...buttonProps} />;
}

type ButtonLinkProps = LinkProps & {
  variant?: ButtonVariant;
  className?: string;
};

/** A link to another page that looks like a button, e.g. "Log in" after verifying an email. */
export function ButtonLink({ variant = "primary", className, ...linkProps }: ButtonLinkProps) {
  const classes = joinClassNames(BASE_CLASSES, LINK_STATE_CLASSES, VARIANT_CLASSES[variant], className);
  return <Link className={classes} {...linkProps} />;
}

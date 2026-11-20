import type { ComponentProps } from "react";
import { Link, type LinkProps } from "react-router";

import { joinClassNames } from "./joinClassNames";

type ButtonVariant = "primary" | "secondary" | "danger";

// Looks and states from STYLES.md section 7.
const BASE_CLASSES =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 font-medium transition";

// Buttons: `enabled:` keeps hover and press effects off disabled buttons, and the press shrink
// only plays when the player allows motion.
const BUTTON_STATE_CLASSES =
  "motion-safe:enabled:active:scale-95 disabled:cursor-not-allowed disabled:bg-surface disabled:text-ink-faint";

const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-ink text-page enabled:hover:bg-ink/85",
  secondary: "border border-ink-faint bg-page text-ink enabled:hover:bg-surface",
  // Rose with On Pastel text, in both themes (STYLES.md section 7).
  danger: "bg-rose text-on-pastel enabled:hover:bg-rose/85",
};

// Links are never disabled, so their hover and press effects don't need `enabled:`
// (which only matches form controls, so it would never match a link).
const LINK_STATE_CLASSES = "motion-safe:active:scale-95";

const LINK_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-ink text-page hover:bg-ink/85",
  secondary: "border border-ink-faint bg-page text-ink hover:bg-surface",
  danger: "bg-rose text-on-pastel hover:bg-rose/85",
};

type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
};

/**
 * The app's button. Primary for the main action on a screen, secondary for the others, danger
 * for actions that are hard to undo (only after the player confirmed what happens).
 * It's `type="button"` unless told otherwise, so it never submits a form by accident.
 */
export function Button({ variant = "primary", type = "button", className, ...buttonProps }: ButtonProps) {
  const classes = joinClassNames(
    BASE_CLASSES,
    BUTTON_STATE_CLASSES,
    BUTTON_VARIANT_CLASSES[variant],
    className,
  );
  return <button type={type} className={classes} {...buttonProps} />;
}

type ButtonLinkProps = LinkProps & {
  variant?: ButtonVariant;
  className?: string;
};

/** A link to another page that looks like a button, e.g. "Log in" after verifying an email. */
export function ButtonLink({ variant = "primary", className, ...linkProps }: ButtonLinkProps) {
  const classes = joinClassNames(BASE_CLASSES, LINK_STATE_CLASSES, LINK_VARIANT_CLASSES[variant], className);
  return <Link className={classes} {...linkProps} />;
}

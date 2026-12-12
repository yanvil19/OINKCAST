import type { ComponentProps } from "react";

import { joinClassNames } from "./joinClassNames";
import { TEXT_LINK_CLASSES } from "./TextLink";

/**
 * A button that looks like a TextLink, for small actions inside a sentence (e.g. "Log in with
 * another account"). It's `type="button"` unless told otherwise, so it never submits a form by accident.
 */
export function TextButton({ type = "button", className, ...buttonProps }: ComponentProps<"button">) {
  return (
    <button
      type={type}
      className={joinClassNames(
        TEXT_LINK_CLASSES,
        "rounded-sm [--button-cap-radius:11px] [--button-inset-x:-4px]",
        className,
      )}
      {...buttonProps}
    />
  );
}

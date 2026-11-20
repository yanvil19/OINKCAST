import { Link, type LinkProps } from "react-router";

// Links are underlined, not only colored, so they're easy to spot in both themes (STYLES.md section 12).
const TEXT_LINK_CLASSES =
  "underline decoration-ink-faint underline-offset-4 transition-colors hover:decoration-ink";

type Props = LinkProps & {
  className?: string;
};

/** A plain underlined link inside the app. Extra classes (spacing, size) are added after the link style. */
export function TextLink({ className, ...linkProps }: Props) {
  let classes = TEXT_LINK_CLASSES;
  if (className) {
    classes = `${TEXT_LINK_CLASSES} ${className}`;
  }

  return <Link className={classes} {...linkProps} />;
}

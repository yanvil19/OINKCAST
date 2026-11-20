import { Link, type LinkProps } from "react-router";

const TEXT_LINK_CLASSES = "underline underline-offset-4 hover:text-ink-soft";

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

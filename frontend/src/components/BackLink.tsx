import type { ReactNode } from "react";
import { Link } from "react-router";

import { ArrowLeftIcon } from "./Icons";

type Props = {
  /** The page this one belongs under, e.g. "/profile" for the account settings. */
  to: string;
  /** Where it goes, said after "Back to", e.g. "your profile". */
  children: ReactNode;
};

/**
 * "Back to ..." at the top of a page (FRONTEND.md section 3): a left arrow and the name of the page
 * one level up. It always goes to that page, not back in the browser's history, so it also works
 * on a page opened from a link or a new tab. A link on its own line with an arrow, so no underline
 * (STYLES.md section 12 only asks that for links inside text). min-h-11 keeps it easy to tap.
 */
export function BackLink({ to, children }: Props) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 items-center gap-2 text-sm text-ink-soft transition-colors hover:text-ink"
    >
      <ArrowLeftIcon />
      <span>Back to {children}</span>
    </Link>
  );
}

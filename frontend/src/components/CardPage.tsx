import type { ReactNode } from "react";

import { Card } from "./Card";

type Props = {
  /** A `BackLink` above the label, e.g. "Back to home" on the login page. */
  backLink?: ReactNode;
  /** The small label above the heading, e.g. "Welcome back". */
  label: string;
  heading: string;
  /** What goes in the card. No card while there's nothing to show yet (e.g. "Checking your link..."). */
  children?: ReactNode;
  /** A line under the card, e.g. "New to Oinkcast? Make an account". */
  footer?: ReactNode;
};

/**
 * A narrow page with an optional back link, a small label and a heading, the content in a card,
 * and an optional line under it. Used by the login pages and the account settings.
 */
export function CardPage({ backLink, label, heading, children, footer }: Props) {
  return (
    <section className="mx-auto max-w-md space-y-8">
      <div className="space-y-4">
        {backLink}
        <p className="mono-label text-ink-faint">{label}</p>
        <h1>{heading}</h1>
      </div>

      {children !== undefined && <Card className="space-y-6">{children}</Card>}

      {footer !== undefined && <p className="text-ink-soft">{footer}</p>}
    </section>
  );
}

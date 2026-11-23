import type { ReactNode } from "react";

import { BackLink } from "../../components/BackLink";
import { Notice } from "../../components/Notice";

// PROJECT-PROTECTION.md section 12: the Terms, Privacy Policy and Community Rules ship as drafts.
const DRAFT_NOTE = "Draft: being reviewed by a lawyer before launch.";

type Props = {
  /** The small label above the heading, e.g. "Legal". */
  label: string;
  heading: string;
  /** Shows the "being reviewed by a lawyer" note at the top. */
  isDraft: boolean;
  children: ReactNode;
};

/**
 * The frame of the legal and help pages (FRONTEND.md section 21): plain text in the readable
 * body font, no login needed.
 */
export function LegalPage({ label, heading, isDraft, children }: Props) {
  return (
    <article className="mx-auto max-w-prose space-y-8">
      <div className="space-y-4">
        <BackLink to="/">home</BackLink>
        <p className="mono-label text-ink-faint">{label}</p>
        <h1>{heading}</h1>
        {isDraft && <Notice tone="info">{DRAFT_NOTE}</Notice>}
      </div>
      <div className="space-y-8 text-ink-soft">{children}</div>
    </article>
  );
}

type SectionProps = {
  heading: string;
  children: ReactNode;
};

/** One part of a legal or help page, with its own heading. */
export function LegalSection({ heading, children }: SectionProps) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl text-ink">{heading}</h2>
      {children}
    </section>
  );
}

type ListProps = {
  items: ReactNode[];
};

/** A short bulleted list inside a legal or help page. */
export function LegalList({ items }: ListProps) {
  return (
    <ul className="list-disc space-y-2 pl-5">
      {items.map((item, index) => (
        // The lists are fixed text that never changes order, so the position is a fine key.
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

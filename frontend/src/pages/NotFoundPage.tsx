import { TextLink } from "../components/TextLink";

/** Shown for any address that isn't a page. */
export function NotFoundPage() {
  return (
    <section className="space-y-4">
      <p className="mono-label text-ink-faint">Error 404</p>
      <h1>Oink? Page not found</h1>
      <p className="text-ink-soft">This page doesn't exist, or it moved somewhere else.</p>
      <TextLink to="/" className="inline-block">
        Back to the home page
      </TextLink>
    </section>
  );
}

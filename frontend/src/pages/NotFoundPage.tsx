import { TextLink } from "../components/TextLink";

/** Shown for any address that isn't a page. */
export function NotFoundPage() {
  return (
    <section className="space-y-4">
      <h1 className="text-3xl">Oink? Page not found</h1>
      <p>This page doesn't exist, or it moved somewhere else.</p>
      <TextLink to="/">Back to the home page</TextLink>
    </section>
  );
}

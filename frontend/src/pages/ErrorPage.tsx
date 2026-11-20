import { TextLink } from "../components/TextLink";

/**
 * Shown when a page crashes. It never shows the error itself: error details are for developers,
 * not players (CODING-RULES.md section 4). React Router already logs the error in the console.
 */
export function ErrorPage() {
  return (
    <section className="space-y-4 p-4">
      <p className="mono-label text-ink-faint">Something broke</p>
      <h1>Oops! Piggy tripped.</h1>
      <p className="text-ink-soft">Something went wrong on our side. Try again?</p>
      {/* A full page load, so the app starts fresh instead of keeping the broken state. */}
      <TextLink to="/" reloadDocument className="inline-block">
        Back to the home page
      </TextLink>
    </section>
  );
}

import { TextLink } from "../components/TextLink";

/**
 * Shown when a page crashes. It never shows the error itself: error details are for developers,
 * not players (CODING-RULES.md section 4). React Router already logs the error in the console.
 */
export function ErrorPage() {
  return (
    <section className="space-y-4 p-4">
      <h1 className="text-3xl">Oops! Piggy tripped 🐷</h1>
      <p>Something went wrong on our side. Try again?</p>
      {/* A full page load, so the app starts fresh instead of keeping the broken state. */}
      <TextLink to="/" reloadDocument>
        Back to the home page
      </TextLink>
    </section>
  );
}

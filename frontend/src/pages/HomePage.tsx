/** Home page. It becomes "my rooms, piggy bank and gift box" once login is built (FRONTEND.md section 3). */
export function HomePage() {
  return (
    <section className="space-y-4">
      <p className="mono-label text-ink-faint">Free-to-play predictions</p>
      <h1>Welcome to Oinkcast</h1>
      <p className="max-w-prose text-ink-soft">
        Make rooms with friends, ask fun questions and guess with free pixel coins.
      </p>
    </section>
  );
}

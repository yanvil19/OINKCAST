import { Link } from "react-router";

/** Top bar on every page. The logo takes you back home. */
export function SiteHeader() {
  return (
    <header className="border-b-3 border-ink bg-white">
      <div className="mx-auto max-w-5xl px-4">
        <Link to="/" className="inline-block py-2 font-pixel text-2xl">
          Oinkcast 🐷
        </Link>
      </div>
    </header>
  );
}

import { Link } from "react-router";

/** Top bar on every page. The logo takes you back home. */
export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto max-w-5xl px-4">
        {/* min-h-14 makes the logo link easy to tap (at least 44px, STYLES.md section 11). */}
        <Link to="/" className="inline-flex min-h-14 items-center font-pixel text-xl leading-none">
          Oinkcast
        </Link>
      </div>
    </header>
  );
}

import { Link } from "react-router";

import { HeaderAccount } from "../features/auth/HeaderAccount";
import { PiggyFace } from "./PiggyFace";

/** Top bar on every page. The logo takes you back home, and the right side has "Log in" or the player's account. */
export function SiteHeader() {
  return (
    // The theme paint covers the header first. It needs its own background (themePaint.ts).
    <header data-theme-paint-part="header" className="border-b border-line bg-page">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4">
        {/* min-h-14 makes the logo link easy to tap (at least 44px, STYLES.md section 11). */}
        <Link
          to="/"
          className="inline-flex min-h-14 shrink-0 items-center gap-2 font-pixel text-xl leading-none"
        >
          <PiggyFace scale={2} />
          Oinkcast
        </Link>
        <HeaderAccount />
      </div>
    </header>
  );
}

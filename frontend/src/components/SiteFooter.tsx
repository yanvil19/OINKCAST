import { Link } from "react-router";

import { version } from "../../package.json";
import { COINS_DISCLAIMER } from "../features/legal/coinsDisclaimer";
import { ThemeToggle } from "../features/theme/ThemeToggle";

const LEGAL_AND_HELP_LINKS = [
  { path: "/terms", label: "Terms" },
  { path: "/privacy", label: "Privacy" },
  { path: "/rules", label: "Rules" },
  { path: "/help", label: "Help" },
];

/** Footer on every page: the coins disclaimer, the legal and help links, the copyright and the theme toggle. */
export function SiteFooter() {
  return (
    // The theme paint covers the footer last. It needs its own background (themePaint.ts).
    <footer data-theme-paint-part="footer" className="border-t border-line bg-page">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10">
        <p className="max-w-2xl text-sm text-ink-soft">{COINS_DISCLAIMER}</p>

        <nav aria-label="Legal and help">
          <ul className="flex flex-wrap gap-x-6">
            {LEGAL_AND_HELP_LINKS.map((link) => (
              <li key={link.path}>
                {/* min-h-11 makes each link at least 44px tall, big enough to tap (STYLES.md section 11). */}
                <Link
                  to={link.path}
                  className="inline-flex min-h-11 items-center mono-label text-ink-faint transition-colors hover:text-ink"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mono-label text-ink-faint">
            <p>© 2026 Oinkcast</p>
            <p>v{version}</p>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}

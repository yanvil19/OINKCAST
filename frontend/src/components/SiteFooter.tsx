import { Link } from "react-router";

import { ThemeToggle } from "../features/theme/ThemeToggle";

// FRONTEND.md section 21 and PROJECT-PROTECTION.md: every page says that coins have no real-world value.
const COINS_DISCLAIMER =
  "Oinkcast coins are free game points. They can't be bought, sold, traded or exchanged for money or prizes, and they have no real-world value.";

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

        {/* The copyright and the theme toggle share one line, centered on each other. */}
        <div className="flex items-center justify-between gap-4">
          <p className="mono-label text-ink-faint">© 2026 Oinkcast</p>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}

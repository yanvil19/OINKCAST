import { TextLink } from "./TextLink";

// FRONTEND.md section 21 and PROJECT-PROTECTION.md: every page says that coins have no real-world value.
const COINS_DISCLAIMER =
  "Oinkcast coins are free game points. They can't be bought, sold, traded or exchanged for money or prizes, and they have no real-world value.";

const LEGAL_AND_HELP_LINKS = [
  { path: "/terms", label: "Terms" },
  { path: "/privacy", label: "Privacy" },
  { path: "/rules", label: "Rules" },
  { path: "/help", label: "Help" },
];

/** Footer on every page: the coins disclaimer and links to the legal and help pages. */
export function SiteFooter() {
  return (
    <footer className="border-t-3 border-ink">
      <div className="mx-auto max-w-5xl space-y-2 px-4 py-6 text-sm text-ink-soft">
        <p>{COINS_DISCLAIMER}</p>
        <nav aria-label="Legal and help">
          <ul className="flex flex-wrap gap-x-6">
            {LEGAL_AND_HELP_LINKS.map((link) => (
              <li key={link.path}>
                {/* py-3 makes each link at least 44px tall, big enough to tap (STYLES.md section 11). */}
                <TextLink to={link.path} className="inline-block py-3">
                  {link.label}
                </TextLink>
              </li>
            ))}
          </ul>
        </nav>
        <p>© 2026 Oinkcast</p>
      </div>
    </footer>
  );
}

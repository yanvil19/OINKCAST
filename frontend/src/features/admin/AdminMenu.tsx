import { NavLink } from "react-router";

type MenuItem = {
  label: string;
  path: string;
  /** Only highlighted on this exact address: "Home" (/admin) shouldn't light up on /admin/settings. */
  isExactMatch: boolean;
};

// Admin management joins this list when it's built.
const MENU_ITEMS: MenuItem[] = [
  { label: "Home", path: "/admin", isExactMatch: true },
  { label: "Users", path: "/admin/users", isExactMatch: false },
  { label: "Moderation", path: "/admin/moderation", isExactMatch: false },
  { label: "System settings", path: "/admin/settings", isExactMatch: false },
  { label: "Audit log", path: "/admin/audit-log", isExactMatch: false },
];

const LINK_CLASSES = "block rounded-lg px-3 py-2 whitespace-nowrap transition-colors";
const CURRENT_PAGE_LINK_CLASSES = `${LINK_CLASSES} bg-page font-medium text-ink`;
const OTHER_PAGE_LINK_CLASSES = `${LINK_CLASSES} text-ink-soft hover:text-ink`;

/** The admin area's side menu, on a Surface panel (STYLES.md section 17). A row on phones. */
export function AdminMenu() {
  return (
    <nav aria-label="Admin menu" className="rounded-xl bg-surface p-2 md:self-start">
      <ul className="flex flex-wrap gap-1 md:flex-col">
        {MENU_ITEMS.map((item) => (
          <li key={item.path}>
            <NavLink to={item.path} end={item.isExactMatch} className={pickLinkClasses}>
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function pickLinkClasses({ isActive }: { isActive: boolean }): string {
  if (isActive) {
    return CURRENT_PAGE_LINK_CLASSES;
  }
  return OTHER_PAGE_LINK_CLASSES;
}

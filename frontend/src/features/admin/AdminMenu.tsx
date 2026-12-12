import { NavLink } from "react-router";

type MenuItem = {
  label: string;
  path: string;
  /** Only highlighted on this exact address: "Home" (/admin) shouldn't light up on /admin/settings. */
  isExactMatch: boolean;
  /** Only the Super Admin sees it (the server refuses everyone else). */
  isSuperAdminOnly: boolean;
};

const MENU_ITEMS: MenuItem[] = [
  { label: "Home", path: "/admin", isExactMatch: true, isSuperAdminOnly: false },
  { label: "Users", path: "/admin/users", isExactMatch: false, isSuperAdminOnly: false },
  { label: "Moderation", path: "/admin/moderation", isExactMatch: false, isSuperAdminOnly: false },
  { label: "System settings", path: "/admin/settings", isExactMatch: false, isSuperAdminOnly: false },
  { label: "Audit log", path: "/admin/audit-log", isExactMatch: false, isSuperAdminOnly: false },
  { label: "Admins", path: "/admin/admins", isExactMatch: false, isSuperAdminOnly: true },
];

const LINK_CLASSES = "pixel-button block rounded-md px-3 py-2 whitespace-nowrap transition-colors";
const CURRENT_PAGE_LINK_CLASSES = `${LINK_CLASSES} button-fill-page font-medium text-ink`;
const OTHER_PAGE_LINK_CLASSES = `${LINK_CLASSES} text-ink-soft hover:text-ink`;

type Props = {
  isSuperAdmin: boolean;
};

/** The admin area's side menu, on a Surface panel (STYLES.md section 17). A row on phones. */
export function AdminMenu({ isSuperAdmin }: Props) {
  const visibleItems = MENU_ITEMS.filter((item) => isSuperAdmin || !item.isSuperAdminOnly);

  return (
    <nav aria-label="Admin menu" className="rounded-xl bg-surface p-2 md:self-start">
      <ul className="flex flex-wrap gap-1 md:flex-col">
        {visibleItems.map((item) => (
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

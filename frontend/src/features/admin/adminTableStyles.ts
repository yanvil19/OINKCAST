// The admin table look (STYLES.md section 17): Geist body text, a Surface header with mono-label
// column names, Line dividers and a Surface row hover.

/**
 * Around the <table>: rounded, and wide tables scroll sideways inside it on phones. `relative`
 * keeps positioned content (like an `sr-only` column name) inside the scroll box: without it,
 * that content sticks out past the screen edge and widens the whole page on phones.
 */
export const ADMIN_TABLE_FRAME_CLASSES = "relative overflow-x-auto rounded-lg border border-line";
export const ADMIN_TABLE_HEADER_CELL_CLASSES = "px-3 py-2 mono-label text-ink-soft";
export const ADMIN_TABLE_CELL_CLASSES = "px-3 py-3 align-top break-words";
export const ADMIN_TABLE_BODY_CLASSES = "divide-y divide-line text-ink";
/** For rows that lead somewhere (a link inside), so the hover shows which row. */
export const ADMIN_TABLE_ROW_CLASSES = "transition-colors hover:bg-surface";

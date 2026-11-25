/**
 * One page of a list from the server. Every list endpoint is paginated: `?page=1&page_size=20`
 * (backend `apps/common/pagination.py`). A page past the end gives the last page.
 */
export type Page<Item> = {
  items: Item[];
  /** How many items the whole list has. */
  count: number;
  page: number;
  page_size: number;
  server_time: string;
};

/** How many items a page has in players' lists: their cards and lines are tall. */
export const SHORT_PAGE_SIZE = 10;
/** How many items a page has in admin tables and queues, and in the deck of active predictions. */
export const LONG_PAGE_SIZE = 20;

/** The query string for one page, e.g. "page=2&page_size=20", plus any filters. */
export function pageQuery(page: number, pageSize: number, filters: Record<string, string> = {}): string {
  const query = new URLSearchParams({ ...filters, page: String(page), page_size: String(pageSize) });
  return query.toString();
}

/** How many pages the whole list has. An empty list still has one (empty) page. */
export function countPages(listPage: Page<unknown>): number {
  return Math.max(1, Math.ceil(listPage.count / listPage.page_size));
}

/**
 * One page of a list from the server. Every list endpoint is paginated: `?page=1&page_size=20`
 * (backend `apps/common/pagination.py`).
 */
export type Page<Item> = {
  items: Item[];
  /** How many items the whole list has. */
  count: number;
  page: number;
  page_size: number;
  server_time: string;
};

/** The query string for one page, e.g. "page=2&page_size=20", plus any filters. */
export function pageQuery(page: number, filters: Record<string, string> = {}): string {
  const query = new URLSearchParams({ ...filters, page: String(page) });
  return query.toString();
}

/** The next page number, or undefined after the last page (for TanStack Query's `useInfiniteQuery`). */
export function nextPageNumber<Item>(lastPage: Page<Item>): number | undefined {
  const itemsSoFar = lastPage.page * lastPage.page_size;
  if (itemsSoFar >= lastPage.count) {
    return undefined;
  }
  return lastPage.page + 1;
}

/** A button for a page, or a gap ("...") that stands for the pages left out. */
export type PageSlot = number | "gap-before" | "gap-after";

// Always this many slots in a long list, so the buttons stay in place from page to page.
const MOST_SLOTS = 7;
// Near an end of the list, this many pages from that end show in a row.
const PAGES_NEAR_AN_END = 5;

/**
 * The pages to offer: the first, the last, and the ones around the page showing.
 * For page 6 of 12: 1 ... 5 6 7 ... 12.
 */
export function pageSlots(page: number, pageCount: number): PageSlot[] {
  if (pageCount <= MOST_SLOTS) {
    return pagesFromTo(1, pageCount);
  }

  const isNearStart = page < PAGES_NEAR_AN_END;
  if (isNearStart) {
    return [...pagesFromTo(1, PAGES_NEAR_AN_END), "gap-after", pageCount];
  }
  const firstPageNearEnd = pageCount - PAGES_NEAR_AN_END + 1;
  const isNearEnd = page > firstPageNearEnd;
  if (isNearEnd) {
    return [1, "gap-before", ...pagesFromTo(firstPageNearEnd, pageCount)];
  }
  return [1, "gap-before", page - 1, page, page + 1, "gap-after", pageCount];
}

function pagesFromTo(firstPage: number, lastPage: number): number[] {
  const pages: number[] = [];
  for (let page = firstPage; page <= lastPage; page += 1) {
    pages.push(page);
  }
  return pages;
}

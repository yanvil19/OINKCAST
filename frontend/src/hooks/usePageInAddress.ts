import { useSearchParams } from "react-router";

const PAGE_PARAM = "page";
const NO_FILTERS: Record<string, string> = {};

/**
 * Which page of a list is showing, for the main list of a screen. It's kept in the address
 * ("?page=3"), so "Back" and a reload open the same page again. The search and filters the page
 * belongs to are kept next to it: with any others, the list starts over at page 1.
 */
export function usePageInAddress(filters = NO_FILTERS): [number, (page: number) => void] {
  const [searchParams, setSearchParams] = useSearchParams();

  function goToPage(page: number) {
    const nextParams = new URLSearchParams(searchParams);
    for (const [name, value] of Object.entries(filters)) {
      setOrDelete(nextParams, name, value);
    }
    setOrDelete(nextParams, PAGE_PARAM, page === 1 ? "" : String(page));
    // The list moves to its own top (PagedList), so the screen doesn't have to.
    setSearchParams(nextParams, { replace: true, preventScrollReset: true });
  }

  const isSameList = Object.entries(filters).every(
    ([name, value]) => (searchParams.get(name) ?? "") === value,
  );
  return [isSameList ? readPage(searchParams.get(PAGE_PARAM)) : 1, goToPage];
}

function setOrDelete(searchParams: URLSearchParams, name: string, value: string) {
  if (value === "") {
    searchParams.delete(name);
    return;
  }
  searchParams.set(name, value);
}

/** The page in the address. Anything that isn't a page number means page 1. */
function readPage(text: string | null): number {
  const page = Number(text);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

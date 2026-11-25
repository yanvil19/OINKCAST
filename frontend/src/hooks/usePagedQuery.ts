import { keepPreviousData, useQuery, type QueryKey, type UseQueryResult } from "@tanstack/react-query";

import type { Page } from "../api/pagination";

type Options<ListPage> = {
  /** The whole list, with its search and filters. The page number is added at the end. */
  listKey: QueryKey;
  page: number;
  fetchPage: (page: number) => Promise<ListPage>;
};

/**
 * One page of a list. Only the page on screen is loaded, and only that page loads again after a
 * change, however long the list is. While another page (or a new search) loads, the last one
 * stays on screen: `PagedList` shows that it's waiting.
 */
export function usePagedQuery<ListPage extends Page<unknown>>({
  listKey,
  page,
  fetchPage,
}: Options<ListPage>): UseQueryResult<ListPage> {
  return useQuery<ListPage>({
    queryKey: [...listKey, page],
    queryFn: () => fetchPage(page),
    placeholderData: keepPreviousData,
  });
}

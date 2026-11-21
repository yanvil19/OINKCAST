import { useInfiniteQuery } from "@tanstack/react-query";

import { nextPageNumber } from "../../api/pagination";
import { fetchCoinHistory } from "../../api/piggyBank";

// Gifts, picks, rewards and refunds all add lines: anything that moves coins refreshes this.
export const COIN_HISTORY_QUERY_KEY = ["coin-history"];

/** My coin history, newest first, one page at a time ("Show more"). */
export function useCoinHistory() {
  return useInfiniteQuery({
    queryKey: COIN_HISTORY_QUERY_KEY,
    queryFn: ({ pageParam }) => fetchCoinHistory(pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPageNumber,
  });
}

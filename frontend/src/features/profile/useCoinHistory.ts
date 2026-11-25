import { fetchCoinHistory } from "../../api/piggyBank";
import { usePagedQuery } from "../../hooks/usePagedQuery";

// Gifts, picks, rewards and refunds all add lines: anything that moves coins refreshes this.
export const COIN_HISTORY_QUERY_KEY = ["coin-history"];

/** One page of my coin history, newest first. */
export function useCoinHistory(page: number) {
  return usePagedQuery({ listKey: COIN_HISTORY_QUERY_KEY, page, fetchPage: fetchCoinHistory });
}

import { useInfiniteQuery } from "@tanstack/react-query";

import {
  fetchFlaggedContent,
  fetchPendingCoinDesigns,
  fetchReports,
  type ReviewStatus,
} from "../../api/adminModeration";
import { nextPageNumber } from "../../api/pagination";

/** Every moderation list starts with this key, so one action can refresh them all. */
export const MODERATION_QUERY_KEY = ["admin-moderation"];

/** Coin reports with this status, newest first, one page at a time ("Show more"). */
export function useReports(status: ReviewStatus) {
  return useInfiniteQuery({
    queryKey: [...MODERATION_QUERY_KEY, "reports", status],
    queryFn: ({ pageParam }) => fetchReports(pageParam, status),
    initialPageParam: 1,
    getNextPageParam: nextPageNumber,
  });
}

/** Coin designs waiting for review, oldest first. */
export function usePendingCoinDesigns() {
  return useInfiniteQuery({
    queryKey: [...MODERATION_QUERY_KEY, "coin-designs"],
    queryFn: ({ pageParam }) => fetchPendingCoinDesigns(pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPageNumber,
  });
}

/** Text saved while the AI was unavailable, with this status. */
export function useFlaggedContent(status: ReviewStatus) {
  return useInfiniteQuery({
    queryKey: [...MODERATION_QUERY_KEY, "flagged-content", status],
    queryFn: ({ pageParam }) => fetchFlaggedContent(pageParam, status),
    initialPageParam: 1,
    getNextPageParam: nextPageNumber,
  });
}

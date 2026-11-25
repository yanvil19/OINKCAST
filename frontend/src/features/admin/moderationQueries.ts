import {
  fetchFlaggedContent,
  fetchPendingCoinDesigns,
  fetchPendingFrames,
  fetchReports,
  type ReviewStatus,
} from "../../api/adminModeration";
import { usePagedQuery } from "../../hooks/usePagedQuery";

/** Every moderation list starts with this key, so one action can refresh them all. */
export const MODERATION_QUERY_KEY = ["admin-moderation"];

/** One page of the reports with this status, newest first. */
export function useReports(status: ReviewStatus, page: number) {
  return usePagedQuery({
    listKey: [...MODERATION_QUERY_KEY, "reports", status],
    page,
    fetchPage: (pageToFetch) => fetchReports(pageToFetch, status),
  });
}

/** One page of the coin designs waiting for review, oldest first. */
export function usePendingCoinDesigns(page: number) {
  return usePagedQuery({
    listKey: [...MODERATION_QUERY_KEY, "coin-designs"],
    page,
    fetchPage: fetchPendingCoinDesigns,
  });
}

/** One page of the profile frames waiting for review, oldest first. */
export function usePendingFrames(page: number) {
  return usePagedQuery({
    listKey: [...MODERATION_QUERY_KEY, "frames"],
    page,
    fetchPage: fetchPendingFrames,
  });
}

/** One page of the text saved while the AI was unavailable, with this status. */
export function useFlaggedContent(status: ReviewStatus, page: number) {
  return usePagedQuery({
    listKey: [...MODERATION_QUERY_KEY, "flagged-content", status],
    page,
    fetchPage: (pageToFetch) => fetchFlaggedContent(pageToFetch, status),
  });
}

import { useInfiniteQuery } from "@tanstack/react-query";

import { nextPageNumber } from "../../api/pagination";
import { fetchRoomPredictions, type PredictionListState } from "../../api/predictions";

/** Every list of predictions starts with this key, so admins can refresh them all at once. */
export const PREDICTIONS_QUERY_KEY = ["predictions"];

/** Every list of one room's predictions (active and past) starts with this key. */
export function roomPredictionsQueryKey(roomId: number) {
  return [...PREDICTIONS_QUERY_KEY, roomId];
}

export function predictionListQueryKey(roomId: number, state: PredictionListState) {
  return [...roomPredictionsQueryKey(roomId), state];
}

/** A room's active or past predictions, one page at a time ("Show more"). */
export function useRoomPredictions(roomId: number, state: PredictionListState) {
  return useInfiniteQuery({
    queryKey: predictionListQueryKey(roomId, state),
    queryFn: ({ pageParam }) => fetchRoomPredictions(roomId, state, pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPageNumber,
  });
}

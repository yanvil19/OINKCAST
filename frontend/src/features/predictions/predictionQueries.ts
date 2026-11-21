import { useInfiniteQuery } from "@tanstack/react-query";

import { nextPageNumber } from "../../api/pagination";
import { fetchRoomPredictions, type PredictionListState } from "../../api/predictions";

export function predictionListQueryKey(roomId: number, state: PredictionListState) {
  return ["predictions", roomId, state];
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

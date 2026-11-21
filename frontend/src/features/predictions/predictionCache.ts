import type { InfiniteData, QueryClient } from "@tanstack/react-query";

import type { Page } from "../../api/pagination";
import type { Prediction } from "../../api/predictions";
import { roomPredictionsQueryKey } from "./predictionQueries";

/**
 * Put a fresh copy of a prediction (from an action's answer) into the room's lists, so the
 * card updates at once without loading the whole list again.
 */
export function replacePredictionInLists(queryClient: QueryClient, updatedPrediction: Prediction): void {
  queryClient.setQueriesData<InfiniteData<Page<Prediction>>>(
    { queryKey: roomPredictionsQueryKey(updatedPrediction.room_id) },
    (lists) => {
      if (lists === undefined) {
        return lists;
      }
      const pages = lists.pages.map((page) => ({
        ...page,
        items: page.items.map((prediction) => {
          if (prediction.id === updatedPrediction.id) {
            return updatedPrediction;
          }
          return prediction;
        }),
      }));
      return { ...lists, pages };
    },
  );
}

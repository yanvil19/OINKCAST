import type { InfiniteData, QueryClient } from "@tanstack/react-query";

import type { Page } from "../../api/pagination";
import type { Prediction } from "../../api/predictions";
import { roomPredictionsQueryKey } from "./predictionQueries";

/**
 * Change one prediction wherever the room's lists (active and past) show it, without loading
 * the lists again. `makeUpdated` gets the saved prediction and returns the changed copy.
 */
export function updatePredictionInLists(
  queryClient: QueryClient,
  roomId: number,
  predictionId: number,
  makeUpdated: (prediction: Prediction) => Prediction,
): void {
  queryClient.setQueriesData<InfiniteData<Page<Prediction>>>(
    { queryKey: roomPredictionsQueryKey(roomId) },
    (lists) => {
      if (lists === undefined) {
        return lists;
      }
      const pages = lists.pages.map((page) => ({
        ...page,
        items: page.items.map((prediction) => {
          if (prediction.id === predictionId) {
            return makeUpdated(prediction);
          }
          return prediction;
        }),
      }));
      return { ...lists, pages };
    },
  );
}

/** Put a fresh copy of a prediction (from an action's answer) into the room's lists. */
export function replacePredictionInLists(queryClient: QueryClient, updatedPrediction: Prediction): void {
  updatePredictionInLists(
    queryClient,
    updatedPrediction.room_id,
    updatedPrediction.id,
    () => updatedPrediction,
  );
}

/** The saved copy of one of the room's predictions, from whichever list has it. */
export function findPredictionInLists(
  queryClient: QueryClient,
  roomId: number,
  predictionId: number,
): Prediction | undefined {
  const savedLists = queryClient.getQueriesData<InfiniteData<Page<Prediction>>>({
    queryKey: roomPredictionsQueryKey(roomId),
  });
  for (const [, lists] of savedLists) {
    for (const page of lists?.pages ?? []) {
      const prediction = page.items.find((item) => item.id === predictionId);
      if (prediction !== undefined) {
        return prediction;
      }
    }
  }
  return undefined;
}

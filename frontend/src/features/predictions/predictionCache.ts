import type { QueryClient } from "@tanstack/react-query";

import type { Page } from "../../api/pagination";
import type { Prediction } from "../../api/predictions";
import { roomPredictionsQueryKey } from "./predictionQueries";

/** What's saved for a list of predictions: the page showing, or the deck's pages. */
type SavedList = Page<Prediction> | Page<Prediction>[];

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
  function updatePage(page: Page<Prediction>): Page<Prediction> {
    const items = page.items.map((prediction) => {
      if (prediction.id === predictionId) {
        return makeUpdated(prediction);
      }
      return prediction;
    });
    return { ...page, items };
  }

  queryClient.setQueriesData<SavedList>({ queryKey: roomPredictionsQueryKey(roomId) }, (savedList) => {
    if (savedList === undefined) {
      return savedList;
    }
    if (Array.isArray(savedList)) {
      return savedList.map(updatePage);
    }
    return updatePage(savedList);
  });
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

/** The saved copy of one of the room's predictions, if a page that was loaded has it. */
export function findPredictionInLists(
  queryClient: QueryClient,
  roomId: number,
  predictionId: number,
): Prediction | undefined {
  const savedLists = queryClient.getQueriesData<SavedList>({ queryKey: roomPredictionsQueryKey(roomId) });
  for (const [, savedList] of savedLists) {
    for (const page of pagesOf(savedList)) {
      const prediction = page.items.find((item) => item.id === predictionId);
      if (prediction !== undefined) {
        return prediction;
      }
    }
  }
  return undefined;
}

function pagesOf(savedList: SavedList | undefined): Page<Prediction>[] {
  if (savedList === undefined) {
    return [];
  }
  return Array.isArray(savedList) ? savedList : [savedList];
}

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { fetchRoomPredictions, type PredictionListState } from "../../api/predictions";
import { usePagedQuery } from "../../hooks/usePagedQuery";
import { fetchDeckPages } from "./deckPages";

/** Every list of predictions starts with this key, so admins can refresh them all at once. */
export const PREDICTIONS_QUERY_KEY = ["predictions"];

/** Every list of one room's predictions (active and past) starts with this key. */
export function roomPredictionsQueryKey(roomId: number) {
  return [...PREDICTIONS_QUERY_KEY, roomId];
}

export function predictionListQueryKey(roomId: number, state: PredictionListState) {
  return [...roomPredictionsQueryKey(roomId), state];
}

/**
 * One page of a room's active or past predictions. With a search, only the ones whose question
 * contains it.
 */
export function useRoomPredictions(roomId: number, state: PredictionListState, search: string, page: number) {
  return usePagedQuery({
    listKey: [...predictionListQueryKey(roomId, state), "list", search],
    page,
    fetchPage: (pageToFetch) => fetchRoomPredictions(roomId, state, search, pageToFetch),
  });
}

/**
 * The room's active predictions around the deck's top card, which is on `topPage`. While other
 * pages or a new search load, the last ones stay on screen.
 */
export function useDeckPages(roomId: number, search: string, topPage: number) {
  return useQuery({
    queryKey: [...predictionListQueryKey(roomId, "active"), "deck", search, topPage],
    queryFn: () => fetchDeckPages(roomId, search, topPage),
    placeholderData: keepPreviousData,
    // Pages the deck left aren't kept. After a live update an old copy would have the top card
    // in another place, on another page, and the deck would go back and forth between the two.
    gcTime: 0,
  });
}

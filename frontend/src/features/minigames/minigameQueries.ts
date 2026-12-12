import { useQuery } from "@tanstack/react-query";

import { fetchMinigameReplay, fetchMinigames } from "../../api/minigames";

export const MINIGAMES_QUERY_KEY = ["minigames"];

export function minigameReplayQueryKey(predictionId: number) {
  return [...MINIGAMES_QUERY_KEY, "replay", predictionId];
}

/** Load the current server's minigames when the chooser opens. */
export function useMinigames() {
  return useQuery({
    queryKey: MINIGAMES_QUERY_KEY,
    queryFn: fetchMinigames,
  });
}

/** A played round's replay. What happened never changes, so it loads once. */
export function useMinigameReplay(predictionId: number) {
  return useQuery({
    queryKey: minigameReplayQueryKey(predictionId),
    queryFn: () => fetchMinigameReplay(predictionId),
    staleTime: Infinity,
  });
}

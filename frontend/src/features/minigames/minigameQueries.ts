import { useQuery } from "@tanstack/react-query";

import { fetchMinigameReplay, fetchMinigames } from "../../api/minigames";

export const MINIGAMES_QUERY_KEY = ["minigames"];

export function minigameReplayQueryKey(predictionId: number) {
  return [...MINIGAMES_QUERY_KEY, "replay", predictionId];
}

/** Every minigame a mod can start. The list only changes with a new server version. */
export function useMinigames() {
  return useQuery({
    queryKey: MINIGAMES_QUERY_KEY,
    queryFn: fetchMinigames,
    staleTime: Infinity,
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

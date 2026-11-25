import { useQuery } from "@tanstack/react-query";

import { fetchDrawingKit } from "../../api/designs";

// The kit only changes with a new release, so fetch it once per visit.
const FOREVER = Infinity;

/** The frame sizes, palettes and templates this player may draw with. */
export function useDrawingKit() {
  return useQuery({ queryKey: ["drawing-kit"], queryFn: fetchDrawingKit, staleTime: FOREVER });
}

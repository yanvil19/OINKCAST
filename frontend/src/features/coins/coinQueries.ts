import { useQuery } from "@tanstack/react-query";

import { fetchCoinPalette, fetchCoinTemplates } from "../../api/coins";

// The palette and templates only change with a new release, so fetch them once per visit.
const FOREVER = Infinity;

export function useCoinPalette() {
  return useQuery({ queryKey: ["coins", "palette"], queryFn: fetchCoinPalette, staleTime: FOREVER });
}

export function useCoinTemplates() {
  return useQuery({ queryKey: ["coins", "templates"], queryFn: fetchCoinTemplates, staleTime: FOREVER });
}

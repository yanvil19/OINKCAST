import { useState } from "react";

import type { CountryOnline } from "../../api/landing";
import { MAP_COUNTRIES, type MapCountry } from "./worldMapPixels";

/** For each country with someone online, the map pixels drawn solid: one per player. */
export type LitPixelsByCountry = ReadonlyMap<string, readonly number[]>;

/** Picks a whole number from 0 up to (not including) `count`. Tests pass their own. */
export type PickIndex = (count: number) => number;

const MAP_COUNTRIES_BY_CODE = new Map<string, MapCountry>(
  MAP_COUNTRIES.map((country) => [country.code, country]),
);

function pickRandomIndex(count: number): number {
  return Math.floor(Math.random() * count);
}

/**
 * Light one random pixel of a country for each player online there (FRONTEND.md section 3,
 * "Landing page"). Pixels lit before stay lit while their players are still counted, so the
 * map doesn't jump around every time the numbers come in: new players light new pixels, and
 * players who left turn the newest ones off. A country with more players than pixels is
 * fully lit. Countries the map doesn't have are left out.
 */
export function updateLitPixels(
  previousLitPixels: LitPixelsByCountry,
  countries: readonly CountryOnline[],
  pickIndex: PickIndex = pickRandomIndex,
): Map<string, number[]> {
  const litPixels = new Map<string, number[]>();

  for (const { country, players_online } of countries) {
    const mapCountry = MAP_COUNTRIES_BY_CODE.get(country);
    if (mapCountry === undefined) {
      continue;
    }

    const litCount = Math.min(players_online, mapCountry.pixels.length);
    const previousPixels = previousLitPixels.get(country) ?? [];
    const countryLitPixels = previousPixels.slice(0, litCount);
    const unlitPixels = mapCountry.pixels.filter((pixel) => !countryLitPixels.includes(pixel));

    while (countryLitPixels.length < litCount) {
      const chosenIndex = pickIndex(unlitPixels.length);
      const chosenPixel = unlitPixels[chosenIndex];
      // Only a pickIndex that goes past the end of the list could get here.
      if (chosenPixel === undefined) {
        break;
      }
      countryLitPixels.push(chosenPixel);
      unlitPixels.splice(chosenIndex, 1);
    }

    litPixels.set(country, countryLitPixels);
  }

  return litPixels;
}

/**
 * The lit pixels for the latest online counts, remembering earlier picks between updates.
 * TanStack Query keeps the same `countries` array while the numbers don't change, so the
 * picks only change when someone comes or goes.
 */
export function useLitPixels(countries: readonly CountryOnline[]): LitPixelsByCountry {
  const [picks, setPicks] = useState(() => ({
    countries,
    litPixels: updateLitPixels(new Map(), countries),
  }));

  // New numbers: update the picks during this render (React's way to adjust state when a
  // prop changes), instead of showing one frame with the old map.
  if (picks.countries !== countries) {
    const litPixels = updateLitPixels(picks.litPixels, countries);
    setPicks({ countries, litPixels });
    return litPixels;
  }

  return picks.litPixels;
}

import { describe, expect, it } from "vitest";

import { updateLitPixels, type PickIndex } from "./litPixels";
import { MAP_COUNTRIES } from "./worldMapPixels";

// The Philippines has 5 pixels on the map, Monaco only 1.
const PHILIPPINES_PIXELS = MAP_COUNTRIES.find((country) => country.code === "PH")?.pixels ?? [];
const MONACO_PIXEL_COUNT = MAP_COUNTRIES.find((country) => country.code === "MC")?.pixels.length;

/** Always takes the first pixel left, so tests know which pixels light up. */
const pickFirst: PickIndex = () => 0;

describe("updateLitPixels", () => {
  it("lights one pixel of the country for each player online there", () => {
    const litPixels = updateLitPixels(new Map(), [{ country: "PH", players_online: 2 }]);

    const philippinesLitPixels = litPixels.get("PH") ?? [];
    expect(philippinesLitPixels).toHaveLength(2);
    expect(new Set(philippinesLitPixels).size).toBe(2);
    for (const pixel of philippinesLitPixels) {
      expect(PHILIPPINES_PIXELS).toContain(pixel);
    }
  });

  it("keeps the pixels already lit when more players come online", () => {
    const firstLitPixels = updateLitPixels(new Map(), [{ country: "PH", players_online: 1 }], pickFirst);

    const nextLitPixels = updateLitPixels(firstLitPixels, [{ country: "PH", players_online: 3 }]);

    expect(nextLitPixels.get("PH")?.[0]).toBe(PHILIPPINES_PIXELS[0]);
    expect(nextLitPixels.get("PH")).toHaveLength(3);
  });

  it("turns pixels off when players leave, and the country off when nobody is left", () => {
    const firstLitPixels = updateLitPixels(new Map(), [{ country: "PH", players_online: 3 }], pickFirst);

    const fewerLitPixels = updateLitPixels(firstLitPixels, [{ country: "PH", players_online: 1 }]);
    const noLitPixels = updateLitPixels(fewerLitPixels, []);

    expect(fewerLitPixels.get("PH")).toEqual([PHILIPPINES_PIXELS[0]]);
    expect(noLitPixels.size).toBe(0);
  });

  it("lights every pixel of a country with more players than pixels", () => {
    const litPixels = updateLitPixels(new Map(), [{ country: "MC", players_online: 40 }]);

    expect(litPixels.get("MC")).toHaveLength(MONACO_PIXEL_COUNT ?? -1);
  });

  it("leaves out countries the map doesn't have", () => {
    const litPixels = updateLitPixels(new Map(), [{ country: "ZZ", players_online: 2 }]);

    expect(litPixels.size).toBe(0);
  });
});

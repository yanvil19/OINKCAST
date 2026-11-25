import { describe, expect, it } from "vitest";

import { findMinigameView, MINIGAME_VIEWS } from "./minigameViews";

// The same size for every game, so their pictures line up on the start form.
const THUMBNAIL_SIZE = 24;

describe("Minigame thumbnails", () => {
  it.each(Object.keys(MINIGAME_VIEWS))("%s has a square thumbnail", (game) => {
    const thumbnail = findMinigameView(game)?.thumbnail;

    expect(thumbnail?.pixels).toHaveLength(THUMBNAIL_SIZE);
    for (const row of thumbnail?.pixels ?? []) {
      expect(row).toHaveLength(THUMBNAIL_SIZE);
    }
  });

  it.each(Object.keys(MINIGAME_VIEWS))("%s has a color for every thumbnail pixel", (game) => {
    const thumbnail = findMinigameView(game)?.thumbnail;

    const usedCharacters = new Set(thumbnail?.pixels.join(""));
    const coloredCharacters = new Set(Object.keys(thumbnail?.colors ?? {}));

    expect(usedCharacters).toEqual(coloredCharacters);
  });
});

import { describe, expect, it } from "vitest";

import { pageSlots } from "./pageNumbers";

describe("pageSlots", () => {
  it("offers every page of a short list", () => {
    expect(pageSlots(1, 2)).toEqual([1, 2]);
    expect(pageSlots(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("offers the first page, the last one and the ones around the page showing", () => {
    expect(pageSlots(6, 12)).toEqual([1, "gap-before", 5, 6, 7, "gap-after", 12]);
  });

  it("offers the pages in a row near the start", () => {
    expect(pageSlots(1, 1_000)).toEqual([1, 2, 3, 4, 5, "gap-after", 1_000]);
    expect(pageSlots(4, 1_000)).toEqual([1, 2, 3, 4, 5, "gap-after", 1_000]);
    expect(pageSlots(5, 1_000)).toEqual([1, "gap-before", 4, 5, 6, "gap-after", 1_000]);
  });

  it("offers the pages in a row near the end", () => {
    expect(pageSlots(1_000, 1_000)).toEqual([1, "gap-before", 996, 997, 998, 999, 1_000]);
    expect(pageSlots(997, 1_000)).toEqual([1, "gap-before", 996, 997, 998, 999, 1_000]);
    expect(pageSlots(996, 1_000)).toEqual([1, "gap-before", 995, 996, 997, "gap-after", 1_000]);
  });

  it("keeps as many slots on every page of a long list, so the buttons stay in place", () => {
    for (let page = 1; page <= 30; page += 1) {
      expect(pageSlots(page, 30)).toHaveLength(7);
      expect(pageSlots(page, 30)).toContain(page);
    }
  });
});

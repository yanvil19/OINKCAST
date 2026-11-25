import { describe, expect, it } from "vitest";

import { fakeApi } from "../../test/fakeApi";
import { samplePage, samplePrediction } from "../../test/sampleData";
import { fetchDeckPages, pageOfCard, pagesNextTo, placeInDeck } from "./deckPages";

describe("pageOfCard", () => {
  it("finds the page a card is on", () => {
    expect(pageOfCard(0, 20)).toBe(1);
    expect(pageOfCard(19, 20)).toBe(1);
    expect(pageOfCard(20, 20)).toBe(2);
  });
});

describe("pagesNextTo", () => {
  it("has the page before and the page after", () => {
    expect(pagesNextTo(5, 500)).toEqual([4, 6]);
  });

  it("goes around the ends, because the deck loops", () => {
    expect(pagesNextTo(1, 500)).toEqual([500, 2]);
    expect(pagesNextTo(500, 500)).toEqual([499, 1]);
  });

  it("never asks for a page twice", () => {
    expect(pagesNextTo(1, 1)).toEqual([]);
    expect(pagesNextTo(1, 2)).toEqual([2]);
    expect(pagesNextTo(2, 2)).toEqual([1]);
  });
});

describe("fetchDeckPages", () => {
  it("loads three pages of a room with 10,000 active predictions, not 500", async () => {
    const sentRequests = fakeApi({
      "GET /api/rooms/7/predictions": (request) => {
        const page = Number(request.query.get("page"));
        return { status: 200, body: samplePage([samplePrediction({ id: page })], { page, count: 10_000 }) };
      },
    });

    const pages = await fetchDeckPages(7, "", 1);

    expect(pages.map((page) => page.page)).toEqual([1, 500, 2]);
    expect(sentRequests).toHaveLength(3);
  });

  it("asks once for a room whose predictions fit on one page", async () => {
    const sentRequests = fakeApi({
      "GET /api/rooms/7/predictions": { status: 200, body: samplePage([samplePrediction()]) },
    });

    await fetchDeckPages(7, "", 1);

    expect(sentRequests).toHaveLength(1);
  });
});

describe("placeInDeck", () => {
  it("puts every loaded prediction at its place in the whole deck", () => {
    const firstPage = samplePage([samplePrediction({ id: 1 }), samplePrediction({ id: 2 })], {
      page_size: 2,
      count: 5,
    });
    const lastPage = samplePage([samplePrediction({ id: 5 })], { page: 3, page_size: 2, count: 5 });

    const predictions = placeInDeck([firstPage, lastPage]);

    expect([...predictions.keys()]).toEqual([0, 1, 4]);
    expect(predictions.get(4)?.id).toBe(5);
  });

  it("places a prediction once when a new one pushed it onto both pages", () => {
    const firstPage = samplePage([samplePrediction({ id: 1 }), samplePrediction({ id: 2 })], {
      page_size: 2,
      count: 4,
    });
    const secondPage = samplePage([samplePrediction({ id: 2 }), samplePrediction({ id: 3 })], {
      page: 2,
      page_size: 2,
      count: 4,
    });

    const predictions = placeInDeck([firstPage, secondPage]);

    expect([...predictions.values()].map((prediction) => prediction.id)).toEqual([1, 2, 3]);
    expect(predictions.has(2)).toBe(false);
  });
});

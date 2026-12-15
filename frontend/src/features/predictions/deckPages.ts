/**
 * Which pages of the active predictions the deck loads (FRONTEND.md section 9): the page its top
 * card is on and the pages right before and after it, however many predictions the room has.
 */
import { countPages, type Page } from "../../api/pagination";
import { fetchRoomPredictions, type Prediction, type PredictionPage } from "../../api/predictions";

/** The active predictions loaded so far, by their place in the whole deck (0 is the newest). */
export type DeckPredictions = ReadonlyMap<number, Prediction>;

/** The page (from 1) with the card at this place in the whole deck (from 0). */
export function pageOfCard(cardIndex: number, pageSize: number): number {
  return Math.floor(cardIndex / pageSize) + 1;
}

/** The pages right before and after this one. The deck loops, so the first and last are neighbors. */
export function pagesNextTo(page: number, pageCount: number): number[] {
  const pageBefore = page > 1 ? page - 1 : pageCount;
  const pageAfter = page < pageCount ? page + 1 : 1;

  const neighbors: number[] = [];
  for (const neighbor of [pageBefore, pageAfter]) {
    // With one or two pages, the neighbors are the page itself or the same page twice.
    if (neighbor !== page && !neighbors.includes(neighbor)) {
      neighbors.push(neighbor);
    }
  }
  return neighbors;
}

/**
 * The page the top card is on, then its neighbors. They come together, so after a live update
 * the deck never mixes new and old pages (its top card would seem to be gone for a moment).
 */
export async function fetchDeckPages(
  roomId: number,
  search: string,
  topPage: number,
): Promise<PredictionPage[]> {
  const pageOfTopCard = await fetchRoomPredictions(roomId, "active", search, topPage);
  const neighbors = pagesNextTo(pageOfTopCard.page, countPages(pageOfTopCard));
  const neighborPages = await Promise.all(
    neighbors.map((page) => fetchRoomPredictions(roomId, "active", search, page)),
  );
  return [pageOfTopCard, ...neighborPages];
}

/** The loaded predictions by their place in the whole deck. */
export function placeInDeck(pages: readonly Page<Prediction>[]): DeckPredictions {
  const predictionsByIndex = new Map<number, Prediction>();
  const placedIds = new Set<number>();

  for (const page of pages) {
    const firstIndex = (page.page - 1) * page.page_size;
    page.items.forEach((prediction, offset) => {
      // A prediction posted between two of the requests can push one onto both pages.
      if (!placedIds.has(prediction.id)) {
        placedIds.add(prediction.id);
        predictionsByIndex.set(firstIndex + offset, prediction);
      }
    });
  }
  return predictionsByIndex;
}

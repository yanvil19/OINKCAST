/**
 * The coin designer (BACKEND.md section 4, "Coins"). A design is `size` × `size` pixels, row by
 * row, each a palette "#RRGGBB" color or null for see-through.
 */
import type { CoinPixels } from "../components/coinArt";
import { apiRequest } from "./client";
import type { MyCoinDesign } from "./rooms";

export type PaletteColor = {
  name: string;
  hex: string;
};

/** The colors the designer offers. The server refuses any other color. */
export type CoinPalette = {
  id: string;
  /** The grid size: 6 in V1. */
  size: number;
  colors: PaletteColor[];
  allows_transparent: boolean;
};

/** A free starter design (heart, star, cat face). */
export type CoinTemplate = CoinPixels & {
  id: number;
  name: string;
};

export function fetchCoinPalette(): Promise<CoinPalette> {
  return apiRequest<CoinPalette>("/api/coins/palette");
}

export function fetchCoinTemplates(): Promise<CoinTemplate[]> {
  return apiRequest<CoinTemplate[]>("/api/coins/templates");
}

/**
 * Save the room's coin (owner). The AI checks it first: it's "approved" right away, or
 * "pending_review" until an admin looks at it (the room shows the default coin until then).
 */
export function saveCoinDesign(roomId: number, coin: CoinPixels): Promise<MyCoinDesign> {
  return apiRequest<MyCoinDesign>(`/api/rooms/${roomId}/coin`, {
    method: "PUT",
    body: { size: coin.size, pixels: coin.pixels },
  });
}

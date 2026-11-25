/**
 * Pixel designs: room coins and profile frames (BACKEND.md section 4, "Pixel designs"). Saving
 * anything outside the player's drawing kit is refused with `invalid_design`.
 */
import type { PixelDesign } from "../components/pixelDesign";
import { apiRequest } from "./client";

/** "approved", or "pending_review" until an admin looks at it, or "rejected" by an admin. */
export type DesignStatus = "approved" | "pending_review" | "rejected";

/** The owner's newest design, with its review status. Everyone may still see an older one. */
export type OwnDesign = PixelDesign & {
  id: number;
  status: DesignStatus;
  ai_flag_reason: string | null;
  updated_at: string;
};

export type PaletteColor = {
  name: string;
  hex: string;
};

export type Palette = {
  id: string;
  name: string;
  colors: PaletteColor[];
};

/** A free starter design (heart, star, cat face, piggy). */
export type DesignTemplate = PixelDesign & {
  id: number;
  name: string;
};

/** What this player may draw with. The server refuses any other size or color. */
export type DrawingKit = {
  /** Frame sizes: 8 means 8x8 pixels. */
  sizes: number[];
  palettes: Palette[];
  templates: DesignTemplate[];
};

export function fetchDrawingKit(): Promise<DrawingKit> {
  return apiRequest<DrawingKit>("/api/me/drawing-kit");
}

/**
 * Save the room's coin (owner). The AI checks it first: it's "approved" right away, or
 * "pending_review" until an admin looks at it (the room keeps its last coin until then).
 */
export function saveRoomCoin(roomId: number, coin: PixelDesign): Promise<OwnDesign> {
  return apiRequest<OwnDesign>(`/api/rooms/${roomId}/coin`, {
    method: "PUT",
    body: { size: coin.size, pixels: coin.pixels },
  });
}

/** Save my profile frame. It gets the same checks as a room's coin. */
export function saveMyFrame(frame: PixelDesign): Promise<OwnDesign> {
  return apiRequest<OwnDesign>("/api/me/frame", {
    method: "PUT",
    body: { size: frame.size, pixels: frame.pixels },
  });
}

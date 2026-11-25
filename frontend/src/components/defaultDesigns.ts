/** What a design is for. Each kind has its own default, shown until a drawing is approved. */
export type DesignKind = "coin" | "frame";

/** The app's own art for a kind: rows of characters and their tokens, for `PixelArt`. */
type DefaultDesign = {
  pixels: readonly string[];
  colors: Record<string, string>;
};

// 8x8 like the free frame (STYLES.md section 8). "k" Coin Ink, "l" Lemon, "p" Peach,
// "b" Bubblegum, "h" Blush, "." see-through.

/** A round coin: Lemon face, a Peach ring, a Coin Ink outline. */
const DEFAULT_COIN_PIXELS = [
  "..kkkk..",
  ".kllllk.",
  "kllppllk",
  "klpllplk",
  "klpllplk",
  "kllppllk",
  ".kllllk.",
  "..kkkk..",
];

/** A pink piggy face. */
const DEFAULT_FRAME_PIXELS = [
  "b......b",
  "bb....bb",
  "bbbbbbbb",
  "bkbbbbkb",
  "bbhhhhbb",
  "bbkhhkbb",
  "bbhhhhbb",
  ".bbbbbb.",
];

export const DEFAULT_DESIGNS: Record<DesignKind, DefaultDesign> = {
  coin: {
    pixels: DEFAULT_COIN_PIXELS,
    colors: { k: "fill-coin-ink", l: "fill-lemon", p: "fill-peach" },
  },
  frame: {
    pixels: DEFAULT_FRAME_PIXELS,
    colors: { b: "fill-bubblegum", h: "fill-blush", k: "fill-coin-ink" },
  },
};

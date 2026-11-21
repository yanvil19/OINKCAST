/**
 * Coin designs as pixel art (STYLES.md section 9). The server stores a design as a list of
 * "#RRGGBB" colors, one per pixel, row by row, with null for see-through pixels. It only
 * accepts the coin designer palette, and each palette color has its own Tailwind token here,
 * so designs keep their colors in both themes without any hex values in components.
 */

/** A coin as the server sends it: `size` × `size` pixels. */
export type CoinPixels = {
  size: number;
  pixels: (string | null)[];
};

// The default coin (STYLES.md section 8): Lemon face, a Peach ring, a Coin Ink outline.
// "o" outline, "l" Lemon, "p" Peach, "." see-through.
export const DEFAULT_COIN_PIXELS = [
  "..oooooo..",
  ".ollllllo.",
  "ollppppllo",
  "olpllllplo",
  "olpllllplo",
  "olpllllplo",
  "olpllllplo",
  "ollppppllo",
  ".ollllllo.",
  "..oooooo..",
];
export const DEFAULT_COIN_COLORS = { o: "fill-coin-ink", l: "fill-lemon", p: "fill-peach" };

/** The coin designer palette (backend `apps/coins/palette.py`), by hex color. */
export const COIN_PALETTE_TOKENS: Record<string, string> = {
  "#A888B5": "fill-grape",
  "#EFB6C8": "fill-bubblegum",
  "#B3C8CF": "fill-fog",
  "#D0E8C5": "fill-mint",
  "#FDDBBB": "fill-peach",
  "#FFE3E3": "fill-blush",
  "#A2D2DF": "fill-sky",
  "#E5D9F2": "fill-lavender",
  "#FFC6C6": "fill-rose",
  "#F3D7CA": "fill-latte",
  "#BED7DC": "fill-seafoam",
  "#F1EF99": "fill-lemon",
  "#2E2440": "fill-coin-ink",
  "#FFFFFF": "fill-coin-white",
};

// PixelArt draws rows of characters, one per pixel. Each palette color gets a letter, and
// "." stays see-through.
const SEE_THROUGH = ".";
const COLOR_LETTERS = "abcdefghijklmn";
const LETTER_BY_HEX = new Map(
  Object.keys(COIN_PALETTE_TOKENS).map((hex, index) => [hex, COLOR_LETTERS[index]]),
);

/** The rows and colors PixelArt needs to draw a coin design. */
export type CoinArt = {
  rows: string[];
  colors: Record<string, string>;
};

export function coinArtFromPixels(coin: CoinPixels): CoinArt {
  const colors: Record<string, string> = {};
  const rows: string[] = [];

  for (let rowIndex = 0; rowIndex < coin.size; rowIndex += 1) {
    let row = "";
    for (let columnIndex = 0; columnIndex < coin.size; columnIndex += 1) {
      const hex = coin.pixels[rowIndex * coin.size + columnIndex] ?? null;
      row += letterForColor(hex, colors);
    }
    rows.push(row);
  }

  return { rows, colors };
}

/** The letter for one pixel's color, adding its token to `colors`. Unknown colors stay see-through. */
function letterForColor(hex: string | null, colors: Record<string, string>): string {
  if (hex === null) {
    return SEE_THROUGH;
  }

  const upperCaseHex = hex.toUpperCase();
  const letter = LETTER_BY_HEX.get(upperCaseHex);
  const token = COIN_PALETTE_TOKENS[upperCaseHex];
  if (letter === undefined || token === undefined) {
    return SEE_THROUGH;
  }

  colors[letter] = token;
  return letter;
}

/** What every minigame's pigs are drawn with: the characters, their colors and a rounded box. */
import type { PixelCanvas } from "./pixelCanvas";

// One character per pixel (PixelArt). "." is see-through.
export const OUTLINE = "o";
export const COAT = "c";
export const PATTERN = "p";
export const SHINE = "w";

/** Fill classes for each coat and pattern color. Full class names, so Tailwind finds them. */
const COAT_FILL_CLASSES = {
  bubblegum: "fill-bubblegum",
  peach: "fill-peach",
  latte: "fill-latte",
  lavender: "fill-lavender",
};
const PATTERN_FILL_CLASSES = {
  grape: "fill-grape",
  sky: "fill-sky",
  mint: "fill-mint",
  lemon: "fill-lemon",
};

type PigColorTraits = {
  coat: keyof typeof COAT_FILL_CLASSES;
  pattern_color: keyof typeof PATTERN_FILL_CLASSES;
};

/**
 * The PixelArt colors for a pig. Outlines use the coin colors, which stay the same in both
 * themes, like the pastels (STYLES.md section 9).
 */
export function pigColors(traits: PigColorTraits): Record<string, string> {
  return {
    [OUTLINE]: "fill-coin-ink",
    [COAT]: COAT_FILL_CLASSES[traits.coat],
    [PATTERN]: PATTERN_FILL_CLASSES[traits.pattern_color],
    [SHINE]: "fill-coin-white",
  };
}

/** A box with an outline and the coat inside. The corners are left out, so it looks round. */
export function drawRoundedBox(
  canvas: PixelCanvas,
  left: number,
  top: number,
  width: number,
  height: number,
): void {
  const right = left + width - 1;
  const bottom = top + height - 1;
  for (let row = top; row <= bottom; row += 1) {
    for (let column = left; column <= right; column += 1) {
      const isLeftOrRight = column === left || column === right;
      const isTopOrBottom = row === top || row === bottom;
      if (isLeftOrRight && isTopOrBottom) {
        continue;
      }
      const isEdge = isLeftOrRight || isTopOrBottom;
      canvas.set(column, row, isEdge ? OUTLINE : COAT);
    }
  }
}

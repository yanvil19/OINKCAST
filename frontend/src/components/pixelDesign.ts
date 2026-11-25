/**
 * Pixel designs players draw: room coins and profile frames (STYLES.md section 9). The server
 * sends a design as a list of "#RRGGBB" colors, one per pixel, row by row, with null for
 * see-through pixels. The colors are data, like text: the server only accepts colors from the
 * player's palettes, and new palettes need no change here.
 */

/** One pixel's color: "#RRGGBB", or null for see-through. */
export type PixelColor = string | null;

/** A design of `size` × `size` pixels. */
export type PixelDesign = {
  size: number;
  pixels: PixelColor[];
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** The color the browser may draw. Anything that isn't a plain "#RRGGBB" stays see-through. */
export function drawableColor(color: PixelColor | undefined): PixelColor {
  if (color === undefined || color === null || !HEX_COLOR.test(color)) {
    return null;
  }
  return color;
}

/** The design as rows of colors, top to bottom. */
export function designRows(design: PixelDesign): PixelColor[][] {
  const rows: PixelColor[][] = [];
  for (let rowIndex = 0; rowIndex < design.size; rowIndex += 1) {
    const row: PixelColor[] = [];
    for (let columnIndex = 0; columnIndex < design.size; columnIndex += 1) {
      row.push(drawableColor(design.pixels[rowIndex * design.size + columnIndex]));
    }
    rows.push(row);
  }
  return rows;
}

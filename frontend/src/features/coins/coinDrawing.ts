/**
 * Drawing on a coin design (FRONTEND.md section 10). Pixels are a flat list, row by row: the
 * pixel at (row, column) is at `row * size + column`. Each color is a palette "#RRGGBB", or
 * null for see-through. Every function returns a new list and leaves the old one alone, so
 * undo can keep the old ones.
 */

/** One pixel's color: a palette "#RRGGBB", or null for see-through. */
export type PixelColor = string | null;

export function emptyPixels(size: number): PixelColor[] {
  return Array.from({ length: size * size }, () => null);
}

/** Color one pixel. */
export function paintPixel(pixels: PixelColor[], pixelIndex: number, color: PixelColor): PixelColor[] {
  const newPixels = [...pixels];
  newPixels[pixelIndex] = color;
  return newPixels;
}

/**
 * The fill bucket: color the pixel and every pixel of the same color connected to it through
 * its sides (not corners), like paint filling an outlined shape.
 */
export function fillArea(
  pixels: PixelColor[],
  size: number,
  startIndex: number,
  color: PixelColor,
): PixelColor[] {
  const colorToReplace = pixels[startIndex];
  if (colorToReplace === undefined || colorToReplace === color) {
    return pixels;
  }

  const newPixels = [...pixels];
  const pixelsToVisit = [startIndex];
  while (pixelsToVisit.length > 0) {
    const pixelIndex = pixelsToVisit.pop();
    if (pixelIndex === undefined || newPixels[pixelIndex] !== colorToReplace) {
      continue;
    }

    newPixels[pixelIndex] = color;
    pixelsToVisit.push(...sideNeighbors(pixelIndex, size));
  }
  return newPixels;
}

/** The pixels above, below, left and right of a pixel that are inside the grid. */
function sideNeighbors(pixelIndex: number, size: number): number[] {
  const row = Math.floor(pixelIndex / size);
  const column = pixelIndex % size;
  const neighbors: number[] = [];

  if (row > 0) {
    neighbors.push(pixelIndex - size);
  }
  if (row < size - 1) {
    neighbors.push(pixelIndex + size);
  }
  if (column > 0) {
    neighbors.push(pixelIndex - 1);
  }
  if (column < size - 1) {
    neighbors.push(pixelIndex + 1);
  }
  return neighbors;
}

/** True when no pixel has a color yet (the server refuses an empty coin). */
export function isBlank(pixels: PixelColor[]): boolean {
  return pixels.every((color) => color === null);
}

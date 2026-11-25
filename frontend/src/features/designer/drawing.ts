/**
 * Drawing on a pixel design of any size (FRONTEND.md section 10). Pixels are a flat list, row by
 * row: the pixel at (row, column) is at `row * size + column`. Every function returns a new
 * design and leaves the old one alone, so undo can keep the old ones.
 */
import type { PixelColor, PixelDesign } from "../../components/pixelDesign";

// Undo remembers this many steps back.
const MOST_UNDO_STEPS = 50;

/** The design on the board, and the older ones Undo brings back (newest last). */
export type Drawing = {
  design: PixelDesign;
  undoSteps: PixelDesign[];
};

export function emptyDesign(size: number): PixelDesign {
  return { size, pixels: Array.from({ length: size * size }, () => null) };
}

/** Color one pixel. */
export function paintPixel(design: PixelDesign, pixelIndex: number, color: PixelColor): PixelDesign {
  const newPixels = [...design.pixels];
  newPixels[pixelIndex] = color;
  return { size: design.size, pixels: newPixels };
}

/**
 * The fill bucket: color the pixel and every pixel of the same color connected to it through
 * its sides (not corners), like paint filling an outlined shape.
 */
export function fillArea(design: PixelDesign, startIndex: number, color: PixelColor): PixelDesign {
  const colorToReplace = design.pixels[startIndex];
  if (colorToReplace === undefined || colorToReplace === color) {
    return design;
  }

  const newPixels = [...design.pixels];
  const pixelsToVisit = [startIndex];
  while (pixelsToVisit.length > 0) {
    const pixelIndex = pixelsToVisit.pop();
    if (pixelIndex === undefined || newPixels[pixelIndex] !== colorToReplace) {
      continue;
    }

    newPixels[pixelIndex] = color;
    pixelsToVisit.push(...sideNeighbors(pixelIndex, design.size));
  }
  return { size: design.size, pixels: newPixels };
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

/**
 * The design on a board of another size, in the middle: with see-through pixels around it on a
 * bigger board, and its outer pixels cut off on a smaller one.
 */
export function fitDesign(design: PixelDesign, size: number): PixelDesign {
  // Rounding towards zero, so going up one size and back down again moves nothing.
  const offset = Math.trunc((size - design.size) / 2);
  const fitted = emptyDesign(size);

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const oldRow = row - offset;
      const oldColumn = column - offset;
      const isRowInside = oldRow >= 0 && oldRow < design.size;
      const isColumnInside = oldColumn >= 0 && oldColumn < design.size;
      if (isRowInside && isColumnInside) {
        fitted.pixels[row * size + column] = design.pixels[oldRow * design.size + oldColumn] ?? null;
      }
    }
  }
  return fitted;
}

/**
 * The design changes to `newDesign`. A whole stroke is one undo step, the design it started
 * from, however many pixels it draws. A change that changes nothing leaves nothing to undo.
 */
export function drawStroke(
  drawing: Drawing,
  designBeforeStroke: PixelDesign,
  newDesign: PixelDesign,
): Drawing {
  if (isSameDesign(newDesign, drawing.design)) {
    return drawing;
  }
  const newestStep = drawing.undoSteps[drawing.undoSteps.length - 1];
  const isStrokeRemembered = newestStep === designBeforeStroke;
  if (isStrokeRemembered) {
    return { ...drawing, design: newDesign };
  }
  const undoSteps = [...drawing.undoSteps, designBeforeStroke].slice(-MOST_UNDO_STEPS);
  return { design: newDesign, undoSteps };
}

/** Back to the design before the last stroke. */
export function undoStroke(drawing: Drawing): Drawing {
  const newestStep = drawing.undoSteps[drawing.undoSteps.length - 1];
  if (newestStep === undefined) {
    return drawing;
  }
  return { design: newestStep, undoSteps: drawing.undoSteps.slice(0, -1) };
}

function isSameDesign(design: PixelDesign, otherDesign: PixelDesign): boolean {
  if (design.size !== otherDesign.size) {
    return false;
  }
  return design.pixels.every((color, pixelIndex) => color === otherDesign.pixels[pixelIndex]);
}

/** True when no pixel has a color yet (the server refuses an empty design). */
export function isBlank(design: PixelDesign): boolean {
  return design.pixels.every((color) => color === null);
}

/** The pixel an arrow key moves to, or null for other keys and at the edge of the board. */
export function pixelAfterArrowKey(key: string, pixelIndex: number, size: number): number | null {
  const row = Math.floor(pixelIndex / size);
  const column = pixelIndex % size;

  if (key === "ArrowUp" && row > 0) {
    return pixelIndex - size;
  }
  if (key === "ArrowDown" && row < size - 1) {
    return pixelIndex + size;
  }
  if (key === "ArrowLeft" && column > 0) {
    return pixelIndex - 1;
  }
  if (key === "ArrowRight" && column < size - 1) {
    return pixelIndex + 1;
  }
  return null;
}

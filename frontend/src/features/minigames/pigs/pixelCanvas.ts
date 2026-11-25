/** A grid of characters to draw pixel art on, for `PixelArt`. Used by every minigame's drawings. */

/** The character for a pixel nothing is drawn on. */
export const SEE_THROUGH = ".";

/** A pixel to draw, as [columns right of a point, rows below it, character]. */
export type PixelOffset = readonly [number, number, string];

/** A grid of pixels to draw on. Pixels outside the grid are skipped. */
export class PixelCanvas {
  private readonly rows: string[][];

  constructor(width: number, height: number) {
    this.rows = [];
    for (let row = 0; row < height; row += 1) {
      this.rows.push(Array.from({ length: width }, () => SEE_THROUGH));
    }
  }

  get(column: number, row: number): string {
    return this.rows[row]?.[column] ?? SEE_THROUGH;
  }

  set(column: number, row: number, character: string): void {
    const pixelRow = this.rows[row];
    if (pixelRow === undefined || column < 0 || column >= pixelRow.length) {
      return;
    }
    pixelRow[column] = character;
  }

  setOffsets(column: number, row: number, offsets: readonly PixelOffset[]): void {
    for (const [columnOffset, rowOffset, character] of offsets) {
      this.set(column + columnOffset, row + rowOffset, character);
    }
  }

  toRows(): string[] {
    return this.rows.map((row) => row.join(""));
  }
}

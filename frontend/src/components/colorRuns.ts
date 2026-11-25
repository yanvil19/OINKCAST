/** Neighboring pixels of one color in a row, drawn as one rectangle: fewer elements, no seams. */
export type ColorRun = {
  x: number;
  y: number;
  length: number;
  color: string;
};

/** Every color run of a picture. `null` pixels are see-through, so they're left out. */
export function findColorRuns(rows: readonly (readonly (string | null)[])[]): ColorRun[] {
  const runs: ColorRun[] = [];

  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const color = row[x] ?? null;
      let length = 1;
      while (x + length < row.length && row[x + length] === color) {
        length += 1;
      }

      if (color !== null) {
        runs.push({ x, y, length, color });
      }
      x += length;
    }
  });

  return runs;
}

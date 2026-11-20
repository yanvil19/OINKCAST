type Props = {
  /** The picture, one string per row. Each character is one pixel, and "." is see-through. */
  pixels: readonly string[];
  /** The Tailwind fill class for each character, e.g. { "#": "fill-ink", o: "fill-page" }. */
  colors: Record<string, string>;
  /** Screen pixels per art pixel. Whole numbers only, so the edges stay crisp (STYLES.md section 5). */
  scale: number;
  className?: string;
};

type ColorRun = {
  x: number;
  y: number;
  length: number;
  character: string;
};

/**
 * Monochrome pixel art as an SVG with crisp edges (STYLES.md section 8). The colors are theme
 * tokens, so the art follows the light and dark themes like the text. Decorative only.
 */
export function PixelArt({ pixels, colors, scale, className }: Props) {
  const width = Math.max(...pixels.map((row) => row.length));
  const height = pixels.length;

  return (
    <svg
      aria-hidden="true"
      width={width * scale}
      height={height * scale}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      className={className}
    >
      {findColorRuns(pixels).map((run) => (
        <rect
          key={`${run.x}-${run.y}`}
          x={run.x}
          y={run.y}
          width={run.length}
          height={1}
          className={colors[run.character]}
        />
      ))}
    </svg>
  );
}

/** Neighboring pixels of the same color in a row become one rectangle: fewer elements, no seams. */
function findColorRuns(pixels: readonly string[]): ColorRun[] {
  const runs: ColorRun[] = [];

  pixels.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const character = row.charAt(x);
      let length = 1;
      while (row.charAt(x + length) === character) {
        length += 1;
      }

      const isSeeThrough = character === ".";
      if (!isSeeThrough) {
        runs.push({ x, y, length, character });
      }
      x += length;
    }
  });

  return runs;
}

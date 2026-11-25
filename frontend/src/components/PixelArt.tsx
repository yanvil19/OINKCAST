import { findColorRuns } from "./colorRuns";

type Props = {
  /** The picture, one string per row. Each character is one pixel, and "." is see-through. */
  pixels: readonly string[];
  /** The Tailwind fill class for each character, e.g. { "#": "fill-ink", o: "fill-page" }. */
  colors: Record<string, string>;
  /** Screen pixels per art pixel. Whole numbers only, so the edges stay crisp (STYLES.md section 5). */
  scale: number;
  className?: string;
};

/**
 * The app's own pixel art as an SVG with crisp edges (STYLES.md section 8). The colors are theme
 * tokens, so the art follows the light and dark themes like the text. Decorative only.
 * `DesignArt` draws the designs players make.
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
      {findColorRuns(pixels.map(charactersOfRow)).map((run) => (
        <rect
          key={`${run.x}-${run.y}`}
          x={run.x}
          y={run.y}
          width={run.length}
          height={1}
          className={colors[run.color]}
        />
      ))}
    </svg>
  );
}

/** The characters of one row, with null for the see-through ones. */
function charactersOfRow(row: string): (string | null)[] {
  return Array.from(row, (character) => {
    if (character === ".") {
      return null;
    }
    return character;
  });
}

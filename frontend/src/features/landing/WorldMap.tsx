import type { LitPixelsByCountry } from "./litPixels";
import { MAP_COUNTRIES, WORLD_MAP_COLUMNS, WORLD_MAP_ROWS } from "./worldMapPixels";

// Each map pixel is a 1x1 cell with a small gap around its square, so the squares read as pixels.
const CELL_GAP = 0.15;
const SQUARE_SIZE = 1 - 2 * CELL_GAP;

/** An SVG path square for one map pixel (pixel number = row * columns + column). */
function squareFor(pixel: number): string {
  const column = pixel % WORLD_MAP_COLUMNS;
  const row = Math.floor(pixel / WORLD_MAP_COLUMNS);
  return `M${column + CELL_GAP} ${row + CELL_GAP}h${SQUARE_SIZE}v${SQUARE_SIZE}h-${SQUARE_SIZE}z`;
}

// Every land pixel once (a tiny country can sit on its neighbor's pixel), drawn as outlines.
const ALL_LAND_PIXELS = new Set(MAP_COUNTRIES.flatMap((country) => country.pixels));
const ALL_LAND_SQUARES = [...ALL_LAND_PIXELS].map(squareFor).join("");

type Props = {
  litPixels: LitPixelsByCountry;
  /** Read out instead of the picture, e.g. "World map: 3 players online in 2 countries". */
  label: string;
};

/**
 * The pixel world map (FRONTEND.md section 3, "Landing page"). Each country is made of square
 * pixels with two looks: an outline (nobody online) or solid (a player online there). The
 * strokes stay 1 screen pixel thick at any size.
 */
export function WorldMap({ litPixels, label }: Props) {
  const litSquares = [...litPixels.values()].flat().map(squareFor).join("");

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${WORLD_MAP_COLUMNS} ${WORLD_MAP_ROWS}`}
      className="block h-auto w-full"
    >
      <path d={ALL_LAND_SQUARES} vectorEffect="non-scaling-stroke" className="fill-none stroke-line-strong" />
      {/* Drawn on top with the same squares, so a solid pixel covers its outline. */}
      <path d={litSquares} vectorEffect="non-scaling-stroke" className="fill-ink stroke-ink" />
    </svg>
  );
}

type LegendProps = {
  isLit: boolean;
};

/** One square of the map, for the legend under it. Decorative only. */
export function MapPixelSample({ isLit }: LegendProps) {
  let squareClasses = "fill-none stroke-line-strong";
  if (isLit) {
    squareClasses = "fill-ink stroke-ink";
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 1 1" className="size-3 shrink-0">
      <path d={squareFor(0)} vectorEffect="non-scaling-stroke" className={squareClasses} />
    </svg>
  );
}

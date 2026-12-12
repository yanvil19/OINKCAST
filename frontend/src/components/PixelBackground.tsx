import { type CSSProperties, useEffect, useId, useRef, useState } from "react";

import "./pixelBackground.css";

// A cell is close to the landing page world map's size at each breakpoint.
const DESKTOP_CELL_SIZE = 8;
const MOBILE_CELL_SIZE = 5;
const MOBILE_BREAKPOINT = 640;
const ROW_COUNT = 3;
const CELL_EDGE = 0.125;
const CELL_FILL = 1 - CELL_EDGE;

// Each # lights one cell in the shared grid.
const SPRITE_ROWS = [
  ["....###.....", "...#####....", "..#######...", ".##########.", "############", ".##########."],
  [
    "##......##",
    "###....###",
    "##########",
    "#.######.#",
    "##########",
    "###....###",
    "###.#..###",
    ".########.",
  ],
  ["..####..", ".##..##.", "##.##.##", "#.####.#", "#.####.#", "##.##.##", ".##..##.", "..####.."],
  [".##.##.", "..###..", "#######", "#..#..#", "#######", ".#.#.#.", ".#.#.#.", ".#####."],
] as const;

const SPRITES = SPRITE_ROWS.map((rows) => ({
  width: rows[0].length,
  height: rows.length,
  path: rows
    .flatMap((row, y) =>
      Array.from(row, (pixel, x) =>
        pixel === "#" ? `M${x + CELL_EDGE} ${y + CELL_EDGE}h${CELL_FILL}v${CELL_FILL}h-${CELL_FILL}z` : "",
      ),
    )
    .join(""),
}));

type Size = { width: number; height: number };
type Grid = Size & { areaColumns: number };

function randomPosition() {
  return { x: 0.24 + Math.random() * 0.42, y: 0.25 + Math.random() * 0.5 };
}

function GridSprite({ slot, grid }: { slot: number; grid: Grid }) {
  const [kind, setKind] = useState(slot % SPRITES.length);
  const [position, setPosition] = useState(randomPosition);
  const sprite = SPRITES[kind]!;
  const areaWidth = grid.width / grid.areaColumns;
  const areaHeight = grid.height / ROW_COUNT;
  const column = Math.round(((slot % grid.areaColumns) + position.x) * areaWidth - sprite.width / 2);
  const row = Math.round((Math.floor(slot / grid.areaColumns) + position.y) * areaHeight - sprite.height / 2);

  function replaceSprite() {
    // Advance by at least one shape. The finished fade hides the change.
    const advance = 1 + Math.floor(Math.random() * (SPRITES.length - 1));
    setKind((kind + advance) % SPRITES.length);
    setPosition(randomPosition());
  }

  return (
    <g transform={`translate(${column} ${row})`}>
      <path
        className="pixel-background-sprite"
        d={sprite.path}
        style={{ "--sprite-delay": `-${4 + slot * 3}s` } as CSSProperties}
        onAnimationIteration={replaceSprite}
      />
    </g>
  );
}

/** A single grid behind the page, with pixel art formed by lighting its cells. */
export function PixelBackground() {
  const patternId = useId();
  const fieldRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);

  useEffect(() => {
    const field = fieldRef.current;
    if (field === null || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      if (entry !== undefined) {
        const { width, height } = entry.contentRect;
        setSize(width > 0 && height > 0 ? { width, height } : null);
      }
    });
    observer.observe(field);
    return () => observer.disconnect();
  }, []);

  let grid: Grid | null = null;
  if (size !== null) {
    const isMobile = size.width < MOBILE_BREAKPOINT;
    const cellSize = isMobile ? MOBILE_CELL_SIZE : DESKTOP_CELL_SIZE;
    grid = { width: size.width / cellSize, height: size.height / cellSize, areaColumns: isMobile ? 2 : 3 };
  }

  return (
    <div aria-hidden="true" className="pixel-background">
      <div ref={fieldRef} className="pixel-background-field">
        {grid !== null && (
          <svg viewBox={`0 0 ${grid.width} ${grid.height}`} aria-hidden="true" shapeRendering="crispEdges">
            <defs>
              <pattern id={patternId} width="1" height="1" patternUnits="userSpaceOnUse">
                <path d={`M0 0H1V${CELL_EDGE}H${CELL_EDGE}V1H0z`} className="pixel-background-grid" />
              </pattern>
            </defs>
            <rect width={grid.width} height={grid.height} fill={`url(#${patternId})`} />
            {Array.from({ length: grid.areaColumns * ROW_COUNT }, (_, slot) => (
              <GridSprite key={slot} slot={slot} grid={grid} />
            ))}
          </svg>
        )}
      </div>
    </div>
  );
}

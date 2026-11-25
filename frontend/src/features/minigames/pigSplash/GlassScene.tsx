import { useMemo } from "react";

import { PixelArt } from "../../../components/PixelArt";
import { drawFloatiePig, FLOATIE_PIG_CANVAS_HEIGHT, floatiePigColors } from "./drawFloatiePig";
import { Faucet, FaucetDrip } from "./Faucet";
import type { FloatiePigLooks } from "./floatiePigTraits";
import {
  BRIM_ROW,
  DRIP_COLUMN,
  DRIP_WIDTH,
  FLOOR_ROW,
  GLASS_LEFT_COLUMN,
  GLASS_RIGHT_COLUMN,
  INSIDE_LEFT_COLUMN,
  INSIDE_WIDTH,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  SPOUT_ROW,
  TABLE_ROW,
  type GlassPicture,
} from "./glassPicture";

const GLASS_WIDTH = GLASS_RIGHT_COLUMN - GLASS_LEFT_COLUMN + 1;

// Waves: each one is this wide, with as much still water next to it.
const WAVE_WIDTH = 4;
const WAVE_COLUMNS = [0, 8, 16, 24, 32];
const WAVES_LENGTH = 40;

// Water running down the outside of the glass, with light streaks in it.
const STREAM_WIDTH = 2;
const STREAK_LENGTH = 3;
const STREAK_SPACING = 9;

type Props = {
  looks: FloatiePigLooks;
  picture: GlassPicture;
  /** Counts up while the replay plays, to move the waves. */
  waveTick?: number;
  /** A width that's a whole number of screen pixels per art pixel: w-22, w-33 or w-44. */
  className?: string;
};

/**
 * One pig and its big glass of water, in pixel art (MINIGAMES.md section 4, "Drawing"). The
 * scene's pastels and Coin ink outlines stay the same in both themes, like every game's art
 * (STYLES.md section 9). Decorative: the text next to it names the pig and says what happened.
 */
export function GlassScene({ looks, picture, waveTick = 0, className = "" }: Props) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
      shapeRendering="crispEdges"
      className={`block h-auto ${className}`}
    >
      <Backdrop />
      <Faucet />
      <GlassBack />
      <Water waterRow={picture.waterRow} />
      <Drips picture={picture} />
      <Pig looks={looks} picture={picture} />
      <WaterInFront picture={picture} waveTick={waveTick} />
      <GlassFront />
      <Spill picture={picture} waveTick={waveTick} />
      <PixelBorder />
    </svg>
  );
}

/** The wall behind the glass, and the table it stands on. */
function Backdrop() {
  const insideWidth = SCENE_WIDTH - 2;
  return (
    <>
      <rect x={1} y={1} width={insideWidth} height={TABLE_ROW - 1} className="fill-blush" />
      <rect
        x={1}
        y={TABLE_ROW}
        width={insideWidth}
        height={SCENE_HEIGHT - TABLE_ROW - 1}
        className="fill-peach"
      />
      <rect x={1} y={TABLE_ROW} width={insideWidth} height={1} className="fill-latte" />
    </>
  );
}

function GlassBack() {
  return (
    <rect
      x={INSIDE_LEFT_COLUMN}
      y={BRIM_ROW}
      width={INSIDE_WIDTH}
      height={FLOOR_ROW - BRIM_ROW}
      className="fill-coin-white opacity-50"
    />
  );
}

type WaterProps = {
  waterRow: number;
};

function Water({ waterRow }: WaterProps) {
  return (
    <rect
      x={INSIDE_LEFT_COLUMN}
      y={waterRow}
      width={INSIDE_WIDTH}
      height={FLOOR_ROW - waterRow}
      className="fill-sky"
    />
  );
}

type DripsProps = {
  picture: GlassPicture;
};

/** The faucet's drips: one hanging from the spout, and the ones falling into the glass. */
function Drips({ picture }: DripsProps) {
  return (
    <>
      {picture.isDripForming && <FaucetDrip row={SPOUT_ROW} />}
      {picture.dripRows.map((row, dripIndex) => (
        <FaucetDrip key={dripIndex} row={row} />
      ))}
    </>
  );
}

type PigProps = {
  looks: FloatiePigLooks;
  picture: GlassPicture;
};

function Pig({ looks, picture }: PigProps) {
  const { pose, air } = picture;
  const pixels = useMemo(() => drawFloatiePig(looks, pose, air), [looks, pose, air]);
  const colors = useMemo(() => floatiePigColors(looks), [looks]);
  const topRow = picture.feetRow - FLOATIE_PIG_CANVAS_HEIGHT;
  return (
    <g transform={`translate(${INSIDE_LEFT_COLUMN} ${topRow})`}>
      <PixelArt pixels={pixels} colors={colors} scale={1} />
    </g>
  );
}

type WaterInFrontProps = {
  picture: GlassPicture;
  waveTick: number;
};

/** The water in front of the pig, so its body shows through, then the waves and drops. */
function WaterInFront({ picture, waveTick }: WaterInFrontProps) {
  const { waterRow, isChoppy, drops, rippleWidth } = picture;
  const waveClass = isChoppy ? "fill-sky" : "fill-coin-white";
  // Waves on choppy water stick out of it. On still water they're only a light line.
  const waveRow = isChoppy ? waterRow - 1 : waterRow;

  return (
    <>
      <rect
        x={INSIDE_LEFT_COLUMN}
        y={waterRow}
        width={INSIDE_WIDTH}
        height={FLOOR_ROW - waterRow}
        className="fill-sky opacity-60"
      />
      {WAVE_COLUMNS.map((waveColumn) => (
        <Wave
          key={waveColumn}
          column={(waveColumn + waveTick) % WAVES_LENGTH}
          row={waveRow}
          className={waveClass}
        />
      ))}
      {rippleWidth > 0 && <Ripple width={rippleWidth} row={waterRow} />}
      {drops.map((drop, dropIndex) => (
        <rect key={dropIndex} x={drop.column} y={drop.row} width={2} height={2} className="fill-sky" />
      ))}
    </>
  );
}

type RippleProps = {
  width: number;
  row: number;
};

/** The ring on the water where a drip landed. */
function Ripple({ width, row }: RippleProps) {
  const column = DRIP_COLUMN - (width - DRIP_WIDTH) / 2;
  return <rect x={column} y={row} width={width} height={1} className="fill-coin-white" />;
}

type WaveProps = {
  /** Where the wave starts inside the glass. Past the right wall it's cut off. */
  column: number;
  row: number;
  className: string;
};

function Wave({ column, row, className }: WaveProps) {
  const width = Math.min(WAVE_WIDTH, INSIDE_WIDTH - column);
  if (width <= 0) {
    return null;
  }
  return <rect x={INSIDE_LEFT_COLUMN + column} y={row} width={width} height={1} className={className} />;
}

/** The glass itself: its walls, rim, thick bottom and a shine. */
function GlassFront() {
  const rimRow = BRIM_ROW - 1;
  const bottomRow = FLOOR_ROW + 1;
  const wallHeight = bottomRow - rimRow;
  return (
    <>
      <rect
        x={INSIDE_LEFT_COLUMN}
        y={FLOOR_ROW}
        width={INSIDE_WIDTH}
        height={1}
        className="fill-coin-white"
      />
      <rect x={GLASS_LEFT_COLUMN} y={rimRow} width={1} height={wallHeight} className="fill-coin-ink" />
      <rect x={GLASS_RIGHT_COLUMN} y={rimRow} width={1} height={wallHeight} className="fill-coin-ink" />
      <rect
        x={GLASS_LEFT_COLUMN + 1}
        y={bottomRow}
        width={GLASS_WIDTH - 2}
        height={1}
        className="fill-coin-ink"
      />
      <rect x={INSIDE_LEFT_COLUMN + 2} y={BRIM_ROW + 3} width={1} height={14} className="fill-coin-white" />
      <rect x={INSIDE_LEFT_COLUMN + 2} y={BRIM_ROW + 19} width={1} height={3} className="fill-coin-white" />
    </>
  );
}

type SpillProps = {
  picture: GlassPicture;
  waveTick: number;
};

/** Water over the rim, down both sides of the glass, and in a puddle on the table. */
function Spill({ picture, waveTick }: SpillProps) {
  const { spilledRows, puddleWidth } = picture;
  if (spilledRows === 0) {
    return null;
  }
  const leftStreamColumn = GLASS_LEFT_COLUMN - STREAM_WIDTH;
  const rightStreamColumn = GLASS_RIGHT_COLUMN + 1;
  const puddleColumn = GLASS_LEFT_COLUMN + 2 - puddleWidth;
  const puddleRowWidth = GLASS_WIDTH - 4 + puddleWidth * 2;
  return (
    <>
      <rect
        x={leftStreamColumn + 1}
        y={BRIM_ROW - 2}
        width={GLASS_WIDTH + STREAM_WIDTH * 2 - 2}
        height={1}
        className="fill-sky"
      />
      <rect
        x={leftStreamColumn}
        y={BRIM_ROW - 1}
        width={GLASS_WIDTH + STREAM_WIDTH * 2}
        height={1}
        className="fill-sky"
      />
      <Stream column={leftStreamColumn} length={spilledRows} waveTick={waveTick} />
      <Stream column={rightStreamColumn} length={spilledRows} waveTick={waveTick} />
      {puddleWidth > 0 && (
        <>
          <rect
            x={puddleColumn + 1}
            y={TABLE_ROW + 1}
            width={puddleRowWidth - 2}
            height={3}
            className="fill-sky"
          />
          <rect x={puddleColumn} y={TABLE_ROW + 2} width={puddleRowWidth} height={1} className="fill-sky" />
        </>
      )}
    </>
  );
}

type StreamProps = {
  column: number;
  /** How many rows it has run down. */
  length: number;
  waveTick: number;
};

/** Water running down one side of the glass, with light streaks running down with it. */
function Stream({ column, length, waveTick }: StreamProps) {
  const streakRows: number[] = [];
  for (let row = waveTick % STREAK_SPACING; row + STREAK_LENGTH <= length; row += STREAK_SPACING) {
    streakRows.push(row);
  }
  return (
    <>
      <rect x={column} y={BRIM_ROW} width={STREAM_WIDTH} height={length} className="fill-sky" />
      {streakRows.map((row) => (
        <rect
          key={row}
          x={column + 1}
          y={BRIM_ROW + row}
          width={1}
          height={STREAK_LENGTH}
          className="fill-coin-white"
        />
      ))}
    </>
  );
}

/** A pixel frame with its corners cut out. Ink, so it shows on the page in both themes. */
function PixelBorder() {
  const lastColumn = SCENE_WIDTH - 1;
  const lastRow = SCENE_HEIGHT - 1;
  return (
    <>
      <rect x={1} y={0} width={SCENE_WIDTH - 2} height={1} className="fill-ink" />
      <rect x={1} y={lastRow} width={SCENE_WIDTH - 2} height={1} className="fill-ink" />
      <rect x={0} y={1} width={1} height={SCENE_HEIGHT - 2} className="fill-ink" />
      <rect x={lastColumn} y={1} width={1} height={SCENE_HEIGHT - 2} className="fill-ink" />
    </>
  );
}

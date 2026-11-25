/**
 * Draw a floatie pig from its looks, as pixel rows for `PixelArt` (MINIGAMES.md section 4,
 * "Drawing"). Front view, facing the player, the same on both sides. Every pig uses the same
 * canvas size, with its feet on the bottom row and its middle in the middle.
 *
 * The same looks always give the same picture: there's no randomness here.
 */
import { COAT, drawRoundedBox, OUTLINE, PATTERN, pigColors, SHINE } from "../pigs/pigPixels";
import { PixelCanvas, type PixelOffset } from "../pigs/pixelCanvas";
import type { FloatiePigLooks } from "./floatiePigTraits";

export const FLOATIE_PIG_CANVAS_WIDTH = 34;
export const FLOATIE_PIG_CANVAS_HEIGHT = 28;
const FEET_ROW = FLOATIE_PIG_CANVAS_HEIGHT - 1;
// The first column right of the middle. Everything is drawn from here to both sides.
const MIDDLE_COLUMN = FLOATIE_PIG_CANVAS_WIDTH / 2;

// More characters, on top of the ones every pig is drawn with (pigPixels.ts).
const FLOATIE = "f";
const DOUGH = "d";
const BEAK = "b";
const STRAW = "r";
const SNOUT = "s";

/**
 * What the pig is doing. A waiting or floating pig rests its arms on its floatie, and a falling
 * or cheering one throws them up. A kicking pig swings its legs out, then in. A sipping pig
 * drinks through a straw.
 */
export type FloatiePigPose = "resting" | "falling" | "kicking_out" | "kicking_in" | "sipping" | "cheering";

/** How much air is left in the floatie: it gets smaller as it goes flat. */
export type FloatieAir = "full" | "soft" | "flat";

const BODY_HEIGHT = 10;
// How many rows the head covers of the top of the body.
const HEAD_OVERLAP = 2;
// All of these are even numbers of columns, so both sides are the same.
const BODY_WIDTH: Record<FloatiePigLooks["belly"], number> = {
  slim: 10,
  round: 14,
  chubby: 16,
  very_chubby: 20,
};
const HEAD_SIZE: Record<FloatiePigLooks["head_size"], { width: number; height: number }> = {
  small: { width: 12, height: 11 },
  normal: { width: 14, height: 12 },
  big: { width: 16, height: 13 },
  giant: { width: 18, height: 14 },
};
const SNOUT_SIZE: Record<FloatiePigLooks["snout"], { width: number; height: number }> = {
  button: { width: 4, height: 4 },
  normal: { width: 6, height: 5 },
  big: { width: 8, height: 5 },
  huge: { width: 10, height: 6 },
};
const LEG_LENGTH: Record<FloatiePigLooks["leg_length"], number> = { stubby: 1, short: 2, normal: 3, tall: 4 };
const LEG_WIDTH = 3;

// How many columns the floatie sticks out on each side of the body, and how tall it is.
const FLOATIE_SIZE: Record<FloatiePigLooks["floatie_size"], { thickness: number; height: number }> = {
  tiny: { thickness: 3, height: 4 },
  small: { thickness: 4, height: 5 },
  normal: { thickness: 5, height: 6 },
  big: { thickness: 6, height: 8 },
};
// A floatie losing air gets thinner and lower.
const SHRINK_BY_AIR: Record<FloatieAir, number> = { full: 0, soft: 1, flat: 2 };
const SMALLEST_FLOATIE_THICKNESS = 1;
const SMALLEST_FLOATIE_HEIGHT = 3;
const STRIPE_WIDTH = 3;

// Ears, as [columns right of the head's right edge, rows below its top, character], and mirrored
// on the left.
const EAR_PIXELS: Record<FloatiePigLooks["ears"], PixelOffset[]> = {
  tiny: [
    [-2, -1, OUTLINE],
    [-1, -1, OUTLINE],
  ],
  pointy: [
    [-1, -2, OUTLINE],
    [-3, -1, OUTLINE],
    [-2, -1, COAT],
    [-1, -1, COAT],
    [0, -1, OUTLINE],
    [-2, -2, OUTLINE],
    [0, 0, OUTLINE],
  ],
  floppy: [
    [-2, -1, OUTLINE],
    [-1, -1, OUTLINE],
    [0, -1, OUTLINE],
    [0, 0, COAT],
    [1, 0, OUTLINE],
    [0, 1, COAT],
    [1, 1, OUTLINE],
    [0, 2, OUTLINE],
    [1, 2, OUTLINE],
  ],
  giant_floppy: [
    [-3, -1, OUTLINE],
    [-2, -1, OUTLINE],
    [-1, -1, OUTLINE],
    [0, -1, OUTLINE],
    [0, 0, COAT],
    [1, 0, OUTLINE],
    [0, 1, COAT],
    [1, 1, COAT],
    [2, 1, OUTLINE],
    [0, 2, COAT],
    [1, 2, COAT],
    [2, 2, OUTLINE],
    [0, 3, COAT],
    [1, 3, COAT],
    [2, 3, OUTLINE],
    [0, 4, OUTLINE],
    [1, 4, OUTLINE],
  ],
};

// Eyes, from the right eye's spot, and mirrored on the left.
const EYE_PIXELS: Record<FloatiePigLooks["eyes"], PixelOffset[]> = {
  dots: [[0, 0, OUTLINE]],
  big: [
    [0, -1, OUTLINE],
    [1, -1, SHINE],
    [0, 0, OUTLINE],
    [1, 0, OUTLINE],
  ],
  sleepy: [
    [0, 0, OUTLINE],
    [1, 0, OUTLINE],
  ],
  sparkly: [
    [0, -1, SHINE],
    [0, 0, OUTLINE],
  ],
};
// Wide open while it falls, and shut with joy while it sips or cheers, whatever its eyes look like.
const WIDE_EYE_PIXELS: PixelOffset[] = EYE_PIXELS.big;
const HAPPY_EYE_PIXELS: PixelOffset[] = [
  [-1, 0, OUTLINE],
  [0, -1, OUTLINE],
  [1, 0, OUTLINE],
];

// Where spots go, from the middle column and the top of the head (not mirrored).
const HEAD_SPOTS: readonly (readonly [number, number])[] = [
  [-4, 1],
  [2, 1],
  [4, 3],
  [-5, 4],
];
const BODY_SPOTS: readonly (readonly [number, number])[] = [
  [-4, 3],
  [3, 3],
  [0, 2],
];
const STRIPE_COLUMNS = [-3, 0, 3];

/** Full class names, so Tailwind finds them. */
const FLOATIE_FILL_CLASSES: Record<FloatiePigLooks["floatie_color"], string> = {
  lemon: "fill-lemon",
  rose: "fill-rose",
  mint: "fill-mint",
  grape: "fill-grape",
};

/** The PixelArt colors for a floatie pig: the pig's own, and its floatie's. */
export function floatiePigColors(looks: FloatiePigLooks): Record<string, string> {
  return {
    ...pigColors(looks),
    [FLOATIE]: FLOATIE_FILL_CLASSES[looks.floatie_color],
    [DOUGH]: "fill-latte",
    [BEAK]: "fill-peach",
    [STRAW]: "fill-rose",
    [SNOUT]: "fill-blush",
  };
}

/** Draws the same pixel on both sides of the middle: 0 is the column next to it. */
function setOnBothSides(
  canvas: PixelCanvas,
  columnsFromMiddle: number,
  row: number,
  character: string,
): void {
  canvas.set(MIDDLE_COLUMN + columnsFromMiddle, row, character);
  canvas.set(MIDDLE_COLUMN - 1 - columnsFromMiddle, row, character);
}

function setOffsetsOnBothSides(
  canvas: PixelCanvas,
  columnsFromMiddle: number,
  row: number,
  offsets: readonly PixelOffset[],
): void {
  for (const [columnOffset, rowOffset, character] of offsets) {
    setOnBothSides(canvas, columnsFromMiddle + columnOffset, row + rowOffset, character);
  }
}

function drawMiddleBox(canvas: PixelCanvas, top: number, width: number, height: number): void {
  drawRoundedBox(canvas, MIDDLE_COLUMN - width / 2, top, width, height);
}

/** The part of the pig that can be under water: from its feet up to its neck, in rows. */
export function floatiePigBodyRows(looks: FloatiePigLooks): number {
  return LEG_LENGTH[looks.leg_length] + BODY_HEIGHT - HEAD_OVERLAP;
}

/** The pig as PixelArt rows, FLOATIE_PIG_CANVAS_WIDTH wide and FLOATIE_PIG_CANVAS_HEIGHT tall. */
export function drawFloatiePig(
  looks: FloatiePigLooks,
  pose: FloatiePigPose = "resting",
  air: FloatieAir = "full",
): string[] {
  const canvas = new PixelCanvas(FLOATIE_PIG_CANVAS_WIDTH, FLOATIE_PIG_CANVAS_HEIGHT);
  const legLength = LEG_LENGTH[looks.leg_length];
  const bodyWidth = BODY_WIDTH[looks.belly];
  const bodyTop = FEET_ROW - legLength - BODY_HEIGHT + 1;
  const head = HEAD_SIZE[looks.head_size];
  const headTop = bodyTop + HEAD_OVERLAP - head.height;

  drawLegs(canvas, bodyWidth, bodyTop + BODY_HEIGHT, legLength, pose);
  drawMiddleBox(canvas, bodyTop, bodyWidth, BODY_HEIGHT);
  if (looks.pattern === "spots") {
    paintCoat(canvas, bodyTop, BODY_SPOTS);
  }
  drawFloatie(canvas, looks, bodyWidth, bodyTop, air);
  drawArms(canvas, bodyWidth, bodyTop, pose);
  drawHead(canvas, looks, headTop, pose);
  if (looks.floatie_style === "duck") {
    const { thickness, height } = floatieSizeOf(looks, air);
    drawDuckHead(canvas, bodyWidth / 2 + thickness, bodyTop + BODY_HEIGHT - height);
  }
  if (pose === "sipping") {
    drawStraw(canvas, headTop + head.height - 2);
  }
  return canvas.toRows();
}

/** Two legs under the body. A kicking pig swings them out, then in. */
function drawLegs(
  canvas: PixelCanvas,
  bodyWidth: number,
  topRow: number,
  legLength: number,
  pose: FloatiePigPose,
): void {
  let legInnerColumn = Math.max(1, bodyWidth / 2 - 6);
  if (pose === "kicking_out") {
    legInnerColumn += 2;
  } else if (pose === "kicking_in") {
    legInnerColumn -= 1;
  }

  for (let rowIndex = 0; rowIndex < legLength; rowIndex += 1) {
    const isFoot = rowIndex === legLength - 1;
    for (let columnIndex = 0; columnIndex < LEG_WIDTH; columnIndex += 1) {
      const isSide = columnIndex === 0 || columnIndex === LEG_WIDTH - 1;
      const character = isFoot || isSide ? OUTLINE : COAT;
      setOnBothSides(canvas, legInnerColumn + columnIndex, topRow + rowIndex, character);
    }
  }
}

/** How far the floatie sticks out and how tall it is, with the air it has left. */
function floatieSizeOf(looks: FloatiePigLooks, air: FloatieAir): { thickness: number; height: number } {
  const size = FLOATIE_SIZE[looks.floatie_size];
  const shrink = SHRINK_BY_AIR[air];
  return {
    thickness: Math.max(size.thickness - shrink, SMALLEST_FLOATIE_THICKNESS),
    height: Math.max(size.height - shrink, SMALLEST_FLOATIE_HEIGHT),
  };
}

/** The floatie ring around the hips, over the body. Its ends curve up a little. */
function drawFloatie(
  canvas: PixelCanvas,
  looks: FloatiePigLooks,
  bodyWidth: number,
  bodyTop: number,
  air: FloatieAir,
): void {
  const { thickness, height } = floatieSizeOf(looks, air);
  const halfWidth = bodyWidth / 2 + thickness;
  // It sits around the hips: its bottom is the body's bottom.
  const top = bodyTop + BODY_HEIGHT - height;

  for (let column = 0; column < halfWidth; column += 1) {
    const columnsFromEnd = halfWidth - 1 - column;
    // The ends are rounded, and sit one row higher than the front.
    const roundedRows = Math.max(0, 2 - columnsFromEnd);
    const lift = column >= bodyWidth / 2 - 2 ? 1 : 0;
    const columnTop = top + roundedRows - lift;
    const columnBottom = top + height - 1 - roundedRows - lift;
    for (let row = columnTop; row <= columnBottom; row += 1) {
      const isEdge = row === columnTop || row === columnBottom || columnsFromEnd === 0;
      const character = isEdge ? OUTLINE : floatieCharacter(looks, column, row - top + lift, height);
      setOnBothSides(canvas, column, row, character);
    }
  }
}

/** The floatie's own look at one of its pixels, by its style. */
function floatieCharacter(
  looks: FloatiePigLooks,
  column: number,
  rowInFloatie: number,
  height: number,
): string {
  if (looks.floatie_style === "stripes") {
    const stripe = Math.floor((column + 1) / STRIPE_WIDTH);
    return stripe % 2 === 0 ? FLOATIE : SHINE;
  }
  if (looks.floatie_style === "dots") {
    const isDotColumn = column % 5 === 1 || column % 5 === 2;
    const isDotRow = rowInFloatie === Math.floor(height / 2);
    return isDotColumn && isDotRow ? SHINE : FLOATIE;
  }
  if (looks.floatie_style === "donut") {
    const isDough = rowInFloatie >= height - 2;
    if (isDough) {
      return DOUGH;
    }
    const isSprinkle = (column + rowInFloatie * 2) % 5 === 0;
    return isSprinkle ? SHINE : FLOATIE;
  }
  return FLOATIE;
}

/** A duck floatie's head, looking right from the floatie's right end. Not mirrored. */
function drawDuckHead(canvas: PixelCanvas, halfWidth: number, floatieTop: number): void {
  const left = MIDDLE_COLUMN + halfWidth - 5;
  const top = floatieTop - 5;
  const duckPixels: PixelOffset[] = [
    [1, 0, OUTLINE],
    [2, 0, OUTLINE],
    [3, 0, OUTLINE],
    [0, 1, OUTLINE],
    [1, 1, FLOATIE],
    [2, 1, FLOATIE],
    [3, 1, FLOATIE],
    [4, 1, OUTLINE],
    [0, 2, OUTLINE],
    [1, 2, FLOATIE],
    [2, 2, FLOATIE],
    [3, 2, OUTLINE],
    [4, 2, BEAK],
    [5, 2, BEAK],
    [0, 3, OUTLINE],
    [1, 3, FLOATIE],
    [2, 3, FLOATIE],
    [3, 3, FLOATIE],
    [4, 3, FLOATIE],
    [5, 3, OUTLINE],
    [1, 4, OUTLINE],
    [2, 4, FLOATIE],
    [3, 4, FLOATIE],
    [4, 4, OUTLINE],
    [1, 5, OUTLINE],
    [2, 5, FLOATIE],
    [3, 5, FLOATIE],
    [4, 5, OUTLINE],
  ];
  canvas.setOffsets(left, top, duckPixels);
}

/** Small arms resting on the floatie, or thrown up next to the head. */
function drawArms(canvas: PixelCanvas, bodyWidth: number, bodyTop: number, pose: FloatiePigPose): void {
  const areArmsUp = pose === "falling" || pose === "cheering";
  const armPixels: PixelOffset[] = areArmsUp
    ? [
        [2, -2, OUTLINE],
        [1, -1, OUTLINE],
        [2, -1, COAT],
        [3, -1, OUTLINE],
        [0, 0, OUTLINE],
        [1, 0, COAT],
        [2, 0, OUTLINE],
        [0, 1, COAT],
        [1, 1, OUTLINE],
      ]
    : [
        [-1, 2, OUTLINE],
        [0, 2, OUTLINE],
        [1, 2, OUTLINE],
        [-2, 3, OUTLINE],
        [-1, 3, COAT],
        [0, 3, COAT],
        [1, 3, OUTLINE],
        [-2, 4, OUTLINE],
        [-1, 4, OUTLINE],
        [0, 4, OUTLINE],
        [1, 4, OUTLINE],
      ];
  setOffsetsOnBothSides(canvas, bodyWidth / 2 - 1, bodyTop, armPixels);
}

/** Where the eyes go: between the snout and the edge of the head. */
function eyeColumnOf(looks: FloatiePigLooks): number {
  const headEdge = HEAD_SIZE[looks.head_size].width / 2 - 1;
  const snoutEdge = SNOUT_SIZE[looks.snout].width / 2;
  return Math.min(Math.floor((headEdge + snoutEdge) / 2), headEdge - 2);
}

/** The head, its ears, pattern, eyes and snout. */
function drawHead(canvas: PixelCanvas, looks: FloatiePigLooks, headTop: number, pose: FloatiePigPose): void {
  const head = HEAD_SIZE[looks.head_size];
  const snout = SNOUT_SIZE[looks.snout];
  const headBottom = headTop + head.height - 1;
  const snoutTop = headBottom - snout.height - 1;
  const eyeColumn = eyeColumnOf(looks);
  // Next to the snout when there's room, else above it, so a wide snout never covers the eyes.
  const isBesideSnout = eyeColumn > snout.width / 2;
  const eyeRow = isBesideSnout ? snoutTop : snoutTop - 1;

  drawMiddleBox(canvas, headTop, head.width, head.height);
  setOffsetsOnBothSides(canvas, head.width / 2 - 1, headTop, EAR_PIXELS[looks.ears]);

  if (looks.pattern === "spots") {
    paintCoat(canvas, headTop, HEAD_SPOTS);
  } else if (looks.pattern === "stripes") {
    paintCoat(
      canvas,
      headTop,
      STRIPE_COLUMNS.flatMap((column) => [[column, 1] as const, [column, 2] as const]),
    );
  } else if (looks.pattern === "patch") {
    paintPatch(canvas, eyeColumn, eyeRow);
  }

  let eyePixels: readonly PixelOffset[] = EYE_PIXELS[looks.eyes];
  if (pose === "falling") {
    eyePixels = WIDE_EYE_PIXELS;
  } else if (pose === "sipping" || pose === "cheering") {
    eyePixels = HAPPY_EYE_PIXELS;
  }
  setOffsetsOnBothSides(canvas, eyeColumn, eyeRow, eyePixels);

  drawSnout(canvas, snoutTop, snout.width, snout.height);
}

/** A light snout with two nostrils. */
function drawSnout(canvas: PixelCanvas, top: number, width: number, height: number): void {
  drawMiddleBox(canvas, top, width, height);
  for (let row = top + 1; row < top + height - 1; row += 1) {
    for (let column = 0; column < width / 2 - 1; column += 1) {
      setOnBothSides(canvas, column, row, SNOUT);
    }
  }
  const nostrilColumn = width >= 6 ? 1 : 0;
  const nostrilRow = top + Math.floor((height - 1) / 2);
  setOnBothSides(canvas, nostrilColumn, nostrilRow, OUTLINE);
}

/** A patch around the right eye. */
function paintPatch(canvas: PixelCanvas, eyeColumn: number, eyeRow: number): void {
  const patchSpots: [number, number][] = [];
  for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
    for (let columnOffset = -1; columnOffset <= 2; columnOffset += 1) {
      patchSpots.push([eyeColumn + columnOffset, rowOffset]);
    }
  }
  paintCoat(canvas, eyeRow, patchSpots);
}

/** Paints the pattern color on coat pixels, at [columns right of the middle, rows below `top`]. */
function paintCoat(canvas: PixelCanvas, top: number, spots: readonly (readonly [number, number])[]): void {
  for (const [columnOffset, rowOffset] of spots) {
    const column = MIDDLE_COLUMN + columnOffset;
    const row = top + rowOffset;
    if (canvas.get(column, row) === COAT) {
      canvas.set(column, row, PATTERN);
    }
  }
}

/** A striped straw from under the snout down into the water, in front of everything. */
function drawStraw(canvas: PixelCanvas, topRow: number): void {
  for (let row = topRow; row <= FEET_ROW; row += 1) {
    const isRose = (row - topRow) % 4 < 2;
    canvas.set(MIDDLE_COLUMN, row, OUTLINE);
    canvas.set(MIDDLE_COLUMN + 1, row, isRose ? STRAW : SHINE);
    canvas.set(MIDDLE_COLUMN + 2, row, OUTLINE);
  }
}

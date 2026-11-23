/**
 * Draw a pig from its looks, as pixel rows for `PixelArt` (MINIGAMES.md section 3, "Drawing").
 * Side view, facing right (the way it runs). Every pig uses the same canvas size, so pigs line
 * up in their lanes whatever their shape.
 *
 * The same looks always give the same picture: there's no randomness here.
 */
import type { PigLooks } from "./pigTraits";

export const PIG_CANVAS_WIDTH = 32;
export const PIG_CANVAS_HEIGHT = 20;
const GROUND_ROW = PIG_CANVAS_HEIGHT - 1;
// Columns left of the body, kept free for the tail.
const TAIL_SPACE = 3;
// Rows above the head, kept free for the ears.
const EAR_SPACE = 2;

// One character per pixel (PixelArt). "." is see-through.
const SEE_THROUGH = ".";
const OUTLINE = "o";
const COAT = "c";
const PATTERN = "p";
const SHINE = "w";

/**
 * What the pig is doing. A running pig swings its legs (reaching, then pushing). A sniffing
 * pig puts its head down to the ground. A lying pig is down on the ground with its eyes open,
 * and a sleeping pig is the same with its eyes shut.
 */
export type PigPose = "standing" | "reaching" | "pushing" | "sniffing" | "lying" | "sleeping";

const BODY_WIDTH: Record<PigLooks["body_length"], number> = { short: 9, normal: 11, long: 13, sausage: 16 };
const BODY_HEIGHT: Record<PigLooks["belly"], number> = { slim: 5, round: 6, chubby: 7, very_chubby: 8 };
const LEG_LENGTH: Record<PigLooks["leg_length"], number> = { stubby: 1, short: 2, normal: 3, tall: 5 };
const LEG_WIDTH: Record<PigLooks["leg_thickness"], number> = { thin: 1, normal: 2, thick: 3, chunky: 4 };
// How many pixels the feet sit ahead of (or behind) the hips.
const LEG_SLOPE_SHIFT: Record<PigLooks["leg_slope"], number> = {
  back: -1,
  straight: 0,
  forward: 1,
  far_forward: 2,
};
// How many columns the head overlaps the front of the body.
const HEAD_OVERLAP = 3;
// The head's width. It's one row less tall than wide.
const HEAD_SIZE: Record<PigLooks["head_size"], number> = { small: 6, normal: 7, big: 8, giant: 10 };
// Width and height of the snout box, which shares its left edge with the head.
const SNOUT_SIZE: Record<PigLooks["snout"], { width: number; height: number }> = {
  button: { width: 2, height: 3 },
  normal: { width: 3, height: 4 },
  big: { width: 4, height: 4 },
  huge: { width: 5, height: 5 },
};

/** A pixel to draw, as [columns right of a point, rows below it, character]. */
type PixelOffset = readonly [number, number, string];

// Tails start at the body's left edge and go left (negative columns) and up (negative rows).
const TAIL_PIXELS: Record<PigLooks["tail"], PixelOffset[]> = {
  tiny: [[-1, 0, OUTLINE]],
  straight: [
    [-1, 0, OUTLINE],
    [-2, -1, OUTLINE],
    [-3, -2, OUTLINE],
  ],
  curl: [
    [-1, 0, OUTLINE],
    [-2, 0, OUTLINE],
    [-3, -1, OUTLINE],
    [-2, -2, OUTLINE],
    [-1, -1, OUTLINE],
  ],
  double_curl: [
    [-1, 0, OUTLINE],
    [-2, 0, OUTLINE],
    [-3, -1, OUTLINE],
    [-3, -2, OUTLINE],
    [-2, -3, OUTLINE],
    [-1, -2, OUTLINE],
    [-2, -1, OUTLINE],
  ],
};

// Ears sit on top of the head, at its back (left), away from the eye. Counted from the head's
// top-left corner. Floppy ears fold back and hang down behind the head.
const EAR_PIXELS: Record<PigLooks["ears"], PixelOffset[]> = {
  tiny: [[1, -1, OUTLINE]],
  pointy: [
    [2, -2, OUTLINE],
    [1, -1, OUTLINE],
    [2, -1, COAT],
    [3, -1, OUTLINE],
  ],
  floppy: [
    [2, -1, OUTLINE],
    [1, -1, OUTLINE],
    [0, -1, OUTLINE],
    [-1, 0, OUTLINE],
    [-1, 1, OUTLINE],
  ],
  giant_floppy: [
    [3, -1, OUTLINE],
    [2, -1, OUTLINE],
    [1, -1, OUTLINE],
    [0, -1, OUTLINE],
    [-1, 0, OUTLINE],
    [0, 0, COAT],
    [-2, 1, OUTLINE],
    [-1, 1, COAT],
    [-2, 2, OUTLINE],
    [-1, 2, OUTLINE],
  ],
};

// Eyes, from the eye's spot near the front of the head.
const EYE_PIXELS: Record<PigLooks["eyes"], PixelOffset[]> = {
  dots: [[0, 0, OUTLINE]],
  big: [
    [-1, 0, SHINE],
    [0, 0, OUTLINE],
    [-1, 1, OUTLINE],
    [0, 1, OUTLINE],
  ],
  sleepy: [
    [-1, 1, OUTLINE],
    [0, 1, OUTLINE],
  ],
  sparkly: [
    [0, -1, SHINE],
    [0, 0, OUTLINE],
  ],
};

// A shut eye, curved like a smile, for a sleeping pig whatever its eyes look like.
// One column further back than the open eyes, so it doesn't touch the snout.
const SHUT_EYE_PIXELS: PixelOffset[] = [
  [-2, 0, OUTLINE],
  [-1, 1, OUTLINE],
  [0, 0, OUTLINE],
];

// Spots, from the top-left pixel inside the body.
const SPOT_OFFSETS: readonly (readonly [number, number])[] = [
  [1, 1],
  [4, 0],
  [7, 2],
  [2, 3],
  [10, 1],
  [12, 3],
];
const PATCH_WIDTH = 3;
const PATCH_HEIGHT = 2;
const STRIPE_GAP = 3;

/** Fill classes for each character, by the pig's colors. Full class names, so Tailwind finds them. */
const COAT_FILL_CLASSES: Record<PigLooks["coat"], string> = {
  bubblegum: "fill-bubblegum",
  peach: "fill-peach",
  latte: "fill-latte",
  lavender: "fill-lavender",
};
const PATTERN_FILL_CLASSES: Record<PigLooks["pattern_color"], string> = {
  grape: "fill-grape",
  sky: "fill-sky",
  mint: "fill-mint",
  lemon: "fill-lemon",
};

/**
 * The PixelArt colors for a pig. Outlines use the coin colors, which stay the same in both
 * themes, like the pastels (STYLES.md section 9).
 */
export function pigColors(looks: PigLooks): Record<string, string> {
  return {
    [OUTLINE]: "fill-coin-ink",
    [COAT]: COAT_FILL_CLASSES[looks.coat],
    [PATTERN]: PATTERN_FILL_CLASSES[looks.pattern_color],
    [SHINE]: "fill-coin-white",
  };
}

/** A grid of pixels to draw on. Pixels outside the grid are skipped. */
class PixelCanvas {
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

  setOffsets(column: number, row: number, offsets: PixelOffset[]): void {
    for (const [columnOffset, rowOffset, character] of offsets) {
      this.set(column + columnOffset, row + rowOffset, character);
    }
  }

  toRows(): string[] {
    return this.rows.map((row) => row.join(""));
  }
}

/** A box with an outline and the coat inside. The corners are left out, so it looks round. */
function drawRoundedBox(canvas: PixelCanvas, left: number, top: number, width: number, height: number) {
  const right = left + width - 1;
  const bottom = top + height - 1;
  for (let row = top; row <= bottom; row += 1) {
    for (let column = left; column <= right; column += 1) {
      const isLeftOrRight = column === left || column === right;
      const isTopOrBottom = row === top || row === bottom;
      if (isLeftOrRight && isTopOrBottom) {
        continue;
      }
      const isEdge = isLeftOrRight || isTopOrBottom;
      canvas.set(column, row, isEdge ? OUTLINE : COAT);
    }
  }
}

/** Where a leg's foot moves in a running step: legs swing out (reaching) or in (pushing). */
function poseShift(pose: PigPose, isFrontLeg: boolean): number {
  const isRunningStep = pose === "reaching" || pose === "pushing";
  if (!isRunningStep) {
    return 0;
  }
  const swingsForward = (pose === "reaching") === isFrontLeg;
  return swingsForward ? 1 : -1;
}

type LegPlan = {
  hipColumn: number;
  topRow: number;
  length: number;
  width: number;
  slopeShift: number;
  poseShiftAtFoot: number;
};

/** One leg, from the hip down. Thin legs are a dark line; thick ones show the coat inside. */
function drawLeg(canvas: PixelCanvas, leg: LegPlan) {
  for (let rowIndex = 0; rowIndex < leg.length; rowIndex += 1) {
    const row = leg.topRow + rowIndex;
    const isFoot = rowIndex === leg.length - 1;
    // The leg leans a little more with every row down.
    let shift = Math.round((leg.slopeShift * (rowIndex + 1)) / leg.length);
    if (isFoot) {
      shift += leg.poseShiftAtFoot;
    }
    const left = leg.hipColumn + shift;
    for (let columnIndex = 0; columnIndex < leg.width; columnIndex += 1) {
      const isSide = columnIndex === 0 || columnIndex === leg.width - 1;
      const character = isFoot || isSide ? OUTLINE : COAT;
      canvas.set(left + columnIndex, row, character);
    }
  }
}

type BodyBox = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/** Spots, a patch or stripes on the coat inside the body. Only coat pixels change. */
function drawPattern(canvas: PixelCanvas, body: BodyBox, pattern: PigLooks["pattern"]) {
  const insideLeft = body.left + 1;
  const insideTop = body.top + 1;
  const insideRight = body.right - 1;
  const insideBottom = body.bottom - 1;

  function paint(column: number, row: number) {
    const isInside = column >= insideLeft && column <= insideRight && row >= insideTop && row <= insideBottom;
    if (isInside && canvas.get(column, row) === COAT) {
      canvas.set(column, row, PATTERN);
    }
  }

  if (pattern === "spots") {
    for (const [columnOffset, rowOffset] of SPOT_OFFSETS) {
      paint(insideLeft + columnOffset, insideTop + rowOffset);
    }
  } else if (pattern === "patch") {
    for (let rowOffset = 0; rowOffset < PATCH_HEIGHT; rowOffset += 1) {
      for (let columnOffset = 0; columnOffset < PATCH_WIDTH; columnOffset += 1) {
        paint(insideLeft + 1 + columnOffset, insideTop + rowOffset);
      }
    }
  } else if (pattern === "stripes") {
    for (let column = insideLeft + 1; column <= insideRight; column += STRIPE_GAP) {
      for (let row = insideTop; row <= insideBottom; row += 1) {
        paint(column, row);
      }
    }
  }
}

/**
 * How many columns from the picture's left edge to the tip of the snout (the pig's front).
 * The race track lines up snouts with the finish line, whatever the pig's shape.
 */
export function columnsToSnoutTip(looks: PigLooks): number {
  const bodyRight = TAIL_SPACE + BODY_WIDTH[looks.body_length] - 1;
  const headRight = bodyRight - HEAD_OVERLAP + HEAD_SIZE[looks.head_size] - 1;
  return headRight + SNOUT_SIZE[looks.snout].width;
}

/**
 * How many columns from the picture's left edge to the front edge of the front feet, where a
 * standing pig touches the ground furthest forward. A pig that trips tips over this point.
 */
export function columnsToFrontFeet(looks: PigLooks): number {
  const bodyRight = TAIL_SPACE + BODY_WIDTH[looks.body_length] - 1;
  // The front leg ends one column inside the body's right edge, and its foot leans with the slope.
  return bodyRight + LEG_SLOPE_SHIFT[looks.leg_slope];
}

/**
 * How far below the ground the pig's lowest point goes when it tips forward by `degrees` over its
 * front feet, in art pixels (0 if nothing does). A pig with a big, low head would push its snout
 * into the ground, so the track lifts a pig that trips by this much and it lands on its snout.
 */
export function sinkWhenTipped(looks: PigLooks, degrees: number): number {
  const angle = (degrees * Math.PI) / 180;
  const tipOverColumn = columnsToFrontFeet(looks);
  let deepestSink = 0;
  drawPig(looks).forEach((row, rowIndex) => {
    for (let column = 0; column < row.length; column += 1) {
      if (row.charAt(column) === SEE_THROUGH) {
        continue;
      }
      // Tipping forward (clockwise), a pixel's bottom-right corner is its lowest point.
      const columnsAhead = column + 1 - tipOverColumn;
      const rowsAboveGround = PIG_CANVAS_HEIGHT - (rowIndex + 1);
      const sink = columnsAhead * Math.sin(angle) - rowsAboveGround * Math.cos(angle);
      deepestSink = Math.max(deepestSink, sink);
    }
  });
  return deepestSink;
}

/** The pig as PixelArt rows, PIG_CANVAS_WIDTH wide and PIG_CANVAS_HEIGHT tall. */
export function drawPig(looks: PigLooks, pose: PigPose = "standing"): string[] {
  const canvas = new PixelCanvas(PIG_CANVAS_WIDTH, PIG_CANVAS_HEIGHT);
  // Lying down (awake or asleep), the pig is on the ground with its legs tucked under it.
  const isLyingDown = pose === "lying" || pose === "sleeping";
  // Sniffing or lying down, its head is down on the ground.
  const isHeadDown = isLyingDown || pose === "sniffing";

  // Legs stand on the ground row; the body sits on top of them.
  const legLength = LEG_LENGTH[looks.leg_length];
  const legWidth = LEG_WIDTH[looks.leg_thickness];
  const bodyWidth = BODY_WIDTH[looks.body_length];
  const bodyHeight = BODY_HEIGHT[looks.belly];
  const bodyBottom = isLyingDown ? GROUND_ROW : GROUND_ROW - legLength;
  const body: BodyBox = {
    left: TAIL_SPACE,
    right: TAIL_SPACE + bodyWidth - 1,
    bottom: bodyBottom,
    top: bodyBottom - bodyHeight + 1,
  };

  // 1. The tail, from the back of the body.
  canvas.setOffsets(body.left, body.top + 1, TAIL_PIXELS[looks.tail]);

  // 2. Two legs: one at the back, one at the front. None show while it lies down.
  const slopeShift = LEG_SLOPE_SHIFT[looks.leg_slope];
  const backLeg: LegPlan = {
    hipColumn: body.left + 1,
    topRow: body.bottom + 1,
    length: legLength,
    width: legWidth,
    slopeShift,
    poseShiftAtFoot: poseShift(pose, false),
  };
  const frontLeg: LegPlan = {
    ...backLeg,
    hipColumn: body.right - legWidth,
    poseShiftAtFoot: poseShift(pose, true),
  };
  if (!isLyingDown) {
    drawLeg(canvas, backLeg);
    drawLeg(canvas, frontLeg);
  }

  // 3. The body and its pattern.
  drawRoundedBox(canvas, body.left, body.top, bodyWidth, bodyHeight);
  drawPattern(canvas, body, looks.pattern);

  // 4. The head, overlapping the front of the body and a little higher. A giant head on short
  //    legs would reach the ground, so it stays one row above it. Sniffing or lying down, the head
  //    goes down until the snout touches the ground. Only the head moves: the columns stay
  //    the same, so the snout still lines up with the finish line.
  const headSize = HEAD_SIZE[looks.head_size];
  const headWidth = headSize;
  const headHeight = headSize - 1;
  const highestHeadTop = EAR_SPACE;
  const lowestHeadTop = GROUND_ROW - headHeight;
  let headTop = Math.max(highestHeadTop, Math.min(body.top - 2, lowestHeadTop));
  if (isHeadDown) {
    headTop = GROUND_ROW - headHeight + 1;
  }
  const headLeft = body.right - HEAD_OVERLAP;
  const headRight = headLeft + headWidth - 1;
  drawRoundedBox(canvas, headLeft, headTop, headWidth, headHeight);

  // 5. The ears on top, then the snout in front: it shares the head's right edge and lines up
  //    with the bottom of the head.
  canvas.setOffsets(headLeft, headTop, EAR_PIXELS[looks.ears]);
  const snout = SNOUT_SIZE[looks.snout];
  const headBottom = headTop + headHeight - 1;
  const snoutTop = headBottom - snout.height + 1;
  drawRoundedBox(canvas, headRight, snoutTop, snout.width, snout.height);
  const hasRoomForNostril = snout.width >= 3;
  if (hasRoomForNostril) {
    canvas.set(headRight + snout.width - 2, snoutTop + 1, OUTLINE);
  }

  // 6. The eye, near the front of the head. Shut while the pig sleeps.
  const eyePixels = pose === "sleeping" ? SHUT_EYE_PIXELS : EYE_PIXELS[looks.eyes];
  canvas.setOffsets(headRight - 2, headTop + 2, eyePixels);

  return canvas.toRows();
}

import { PixelCanvas } from "../pigs/pixelCanvas";
import { drawRoundedBox } from "../pigs/pigPixels";

export const SITTING_PIG_COLORS = {
  o: "fill-coin-ink",
  c: "fill-bubblegum",
  b: "fill-rose",
  p: "fill-blush",
  w: "fill-coin-white",
};

/** The sitting mascot squints when eating and looks startled after a fart. */
export function drawSittingPig(isStartled: boolean, isEating = false): string[] {
  const pig = new PixelCanvas(24, 24);
  drawRoundedBox(pig, 5, 11, 14, 11);
  drawRoundedBox(pig, 8, 14, 8, 7);
  drawRoundedBox(pig, 4, 1, 5, 7);
  drawRoundedBox(pig, 15, 1, 5, 7);
  drawRoundedBox(pig, 3, 4, 18, 12);
  drawRoundedBox(pig, 4, 18, 7, 5);
  drawRoundedBox(pig, 13, 18, 7, 5);
  drawRoundedBox(pig, 8, 9, 8, 5);
  pig.set(10, 11, "o");
  pig.set(13, 11, "o");

  for (const eye of [6, 17]) {
    pig.set(eye, 9, "o");
    if (isEating) {
      pig.set(eye - 1, 8, "o");
      pig.set(eye + 1, 8, "o");
    } else {
      pig.set(eye, 8, "o");
    }
    pig.set(eye, 12, "b");
    if (isStartled) {
      pig.set(eye, 7, "w");
      pig.set(eye - 1, 12, "p");
      pig.set(eye + 1, 12, "p");
    }
  }
  if (isEating) {
    for (let y = 14; y <= 16; y++) {
      for (let x = 10; x <= 13; x++) {
        pig.set(x, y, y === 16 && x > 10 && x < 13 ? "b" : "o");
      }
    }
  } else if (isStartled) {
    pig.set(11, 14, "o");
    pig.set(12, 14, "o");
    pig.set(11, 15, "o");
    pig.set(12, 15, "o");
  }

  return pig.toRows();
}

export const PIG_FART_THUMBNAIL = { pixels: drawSittingPig(false), colors: SITTING_PIG_COLORS };

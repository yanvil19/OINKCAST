import { describe, expect, it } from "vitest";

import type { PixelColor, PixelDesign } from "../../components/pixelDesign";
import {
  drawStroke,
  emptyDesign,
  fillArea,
  fitDesign,
  isBlank,
  paintPixel,
  pixelAfterArrowKey,
  undoStroke,
  type Drawing,
} from "./drawing";

const PINK = "#EFB6C8";
const INK = "#2E2440";
// A see-through pixel. Short on purpose, so the grids below read like little pictures.
const _ = null;

function design(size: number, pixels: PixelColor[]): PixelDesign {
  return { size, pixels };
}

describe("paintPixel", () => {
  it("colors one pixel and leaves the old design alone", () => {
    const blank = emptyDesign(2);

    const painted = paintPixel(blank, 3, PINK);

    expect(painted).toEqual(design(2, [_, _, _, PINK]));
    expect(blank).toEqual(design(2, [_, _, _, _]));
  });
});

describe("fillArea", () => {
  it("fills the connected area inside an outline, and not past it", () => {
    // A 4x4 grid with an Ink wall down column 1: only the left strip gets filled.
    // prettier-ignore
    const withWall = design(4, [
      _, INK, _, _,
      _, INK, _, _,
      _, INK, _, _,
      _, INK, _, _,
    ]);

    const filled = fillArea(withWall, 0, PINK);

    // prettier-ignore
    expect(filled.pixels).toEqual([
      PINK, INK, _, _,
      PINK, INK, _, _,
      PINK, INK, _, _,
      PINK, INK, _, _,
    ]);
  });

  it("doesn't leak through corners", () => {
    // prettier-ignore
    const diagonal = design(2, [
      _, INK,
      INK, _,
    ]);

    const filled = fillArea(diagonal, 0, PINK);

    // prettier-ignore
    expect(filled.pixels).toEqual([
      PINK, INK,
      INK, _,
    ]);
  });

  it("changes nothing when the area already has that color", () => {
    const pink = design(2, [PINK, PINK, PINK, PINK]);

    expect(fillArea(pink, 0, PINK)).toBe(pink);
  });
});

describe("fitDesign", () => {
  const pinkSquare = design(2, [PINK, PINK, PINK, PINK]);

  it("puts a smaller design in the middle of the board", () => {
    const fitted = fitDesign(pinkSquare, 4);

    // prettier-ignore
    expect(fitted).toEqual(design(4, [
      _, _, _, _,
      _, PINK, PINK, _,
      _, PINK, PINK, _,
      _, _, _, _,
    ]));
  });

  it("cuts the outer pixels off on a smaller board", () => {
    // prettier-ignore
    const framed = design(4, [
      INK, INK, INK, INK,
      INK, PINK, PINK, INK,
      INK, PINK, PINK, INK,
      INK, INK, INK, INK,
    ]);

    expect(fitDesign(framed, 2)).toEqual(pinkSquare);
  });

  it.each([3, 4, 5, 10])("moves nothing when the board goes to %i and back", (otherSize) => {
    const corner = design(2, [PINK, _, _, _]);

    const andBack = fitDesign(fitDesign(corner, otherSize), 2);

    expect(andBack).toEqual(corner);
  });

  it("opens a 6x6 coin from before 8x8 frames in the middle", () => {
    const oldCoin = design(
      6,
      Array.from({ length: 36 }, () => PINK),
    );

    const fitted = fitDesign(oldCoin, 8);

    const pixelsWithColor = fitted.pixels.filter((color) => color !== null);
    expect(pixelsWithColor).toHaveLength(36);
    // The first row and the first column stay empty.
    expect(fitted.pixels.slice(0, 9)).toEqual([_, _, _, _, _, _, _, _, _]);
    expect(fitted.pixels[9]).toBe(PINK);
  });
});

describe("drawStroke", () => {
  function blankDrawing(): Drawing {
    return { design: emptyDesign(2), undoSteps: [] };
  }

  function pinkCorner(): Drawing {
    return { design: design(2, [PINK, _, _, _]), undoSteps: [] };
  }

  it("makes a whole stroke one undo step", () => {
    const blank = blankDrawing();

    const afterOnePixel = drawStroke(blank, blank.design, paintPixel(blank.design, 0, PINK));
    const afterTwoPixels = drawStroke(afterOnePixel, blank.design, paintPixel(afterOnePixel.design, 1, PINK));

    expect(afterTwoPixels.design.pixels).toEqual([PINK, PINK, _, _]);
    expect(undoStroke(afterTwoPixels)).toEqual(blank);
  });

  it("leaves nothing to undo when nothing changed", () => {
    const drawing = pinkCorner();

    const drawnAgain = drawStroke(drawing, drawing.design, paintPixel(drawing.design, 0, PINK));

    expect(drawnAgain).toBe(drawing);
  });

  it("counts a stroke that starts on a pixel it doesn't change", () => {
    const drawing = pinkCorner();

    const started = drawStroke(drawing, drawing.design, paintPixel(drawing.design, 0, PINK));
    const dragged = drawStroke(started, drawing.design, paintPixel(started.design, 1, PINK));

    expect(dragged.design.pixels).toEqual([PINK, PINK, _, _]);
    expect(undoStroke(dragged)).toEqual(drawing);
  });

  it("brings the old size back when a size change is undone", () => {
    const drawing = pinkCorner();

    const bigger = drawStroke(drawing, drawing.design, fitDesign(drawing.design, 4));

    expect(bigger.design.size).toBe(4);
    expect(undoStroke(bigger)).toEqual(drawing);
  });

  it("remembers only the newest 50 steps", () => {
    let drawing = blankDrawing();

    for (let strokeNumber = 0; strokeNumber < 60; strokeNumber += 1) {
      const isEvenStroke = strokeNumber % 2 === 0;
      const color = isEvenStroke ? PINK : INK;
      drawing = drawStroke(drawing, drawing.design, paintPixel(drawing.design, 0, color));
    }

    expect(drawing.undoSteps).toHaveLength(50);
  });
});

describe("undoStroke", () => {
  it("does nothing when there's nothing to undo", () => {
    const drawing: Drawing = { design: emptyDesign(2), undoSteps: [] };

    expect(undoStroke(drawing)).toBe(drawing);
  });
});

describe("isBlank", () => {
  it("is true only while no pixel has a color", () => {
    expect(isBlank(emptyDesign(8))).toBe(true);
    expect(isBlank(paintPixel(emptyDesign(8), 10, INK))).toBe(false);
  });
});

describe("pixelAfterArrowKey", () => {
  // The middle of a 3x3 board is pixel 4.
  it.each([
    ["ArrowUp", 1],
    ["ArrowDown", 7],
    ["ArrowLeft", 3],
    ["ArrowRight", 5],
  ])("%s moves from the middle to pixel %i", (key, expectedPixel) => {
    expect(pixelAfterArrowKey(key, 4, 3)).toBe(expectedPixel);
  });

  it.each([
    ["ArrowUp", 0],
    ["ArrowLeft", 3],
    ["ArrowRight", 2],
    ["ArrowDown", 8],
    ["Enter", 4],
  ])("%s on pixel %i stays there", (key, pixelIndex) => {
    expect(pixelAfterArrowKey(key, pixelIndex, 3)).toBeNull();
  });
});

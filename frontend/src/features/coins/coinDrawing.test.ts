import { describe, expect, it } from "vitest";

import { emptyPixels, fillArea, isBlank, paintPixel, type PixelColor } from "./coinDrawing";

const PINK = "#EFB6C8";
const INK = "#2E2440";
// A see-through pixel. Short on purpose, so the grids below read like little pictures.
const _ = null;

describe("paintPixel", () => {
  it("colors one pixel and leaves the old design alone", () => {
    const blank = emptyPixels(2);

    const painted = paintPixel(blank, 3, PINK);

    expect(painted).toEqual([_, _, _, PINK]);
    expect(blank).toEqual([_, _, _, _]);
  });
});

describe("fillArea", () => {
  it("fills the connected area inside an outline, and not past it", () => {
    // A 4x4 grid with an Ink wall down column 1: only the left strip gets filled.
    // prettier-ignore
    const pixels: PixelColor[] = [
      _, INK, _, _,
      _, INK, _, _,
      _, INK, _, _,
      _, INK, _, _,
    ];

    const filled = fillArea(pixels, 4, 0, PINK);

    // prettier-ignore
    expect(filled).toEqual([
      PINK, INK, _, _,
      PINK, INK, _, _,
      PINK, INK, _, _,
      PINK, INK, _, _,
    ]);
  });

  it("doesn't leak through corners", () => {
    // prettier-ignore
    const pixels: PixelColor[] = [
      _, INK,
      INK, _,
    ];

    const filled = fillArea(pixels, 2, 0, PINK);

    // prettier-ignore
    expect(filled).toEqual([
      PINK, INK,
      INK, _,
    ]);
  });

  it("changes nothing when the area already has that color", () => {
    const pixels: PixelColor[] = [PINK, PINK, PINK, PINK];

    expect(fillArea(pixels, 2, 0, PINK)).toBe(pixels);
  });
});

describe("isBlank", () => {
  it("is true only while no pixel has a color", () => {
    expect(isBlank(emptyPixels(6))).toBe(true);
    expect(isBlank(paintPixel(emptyPixels(6), 10, INK))).toBe(false);
  });
});

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DEFAULT_DESIGNS } from "./defaultDesigns";
import { DesignIcon } from "./DesignIcon";
import type { PixelColor } from "./pixelDesign";

function solidDesign(size: number, color: PixelColor = "#D0E8C5") {
  return { size, pixels: Array.from({ length: size * size }, () => color) };
}

describe("DesignIcon", () => {
  // Whole-number scales only, so a 10x10 design is 20px instead of 24px.
  it.each([
    [6, "24"],
    [8, "24"],
    [9, "18"],
    [10, "20"],
    [12, "24"],
    [16, "16"],
  ])("draws a %ix%i design small with crisp pixels", (size, expectedWidth) => {
    const { container } = render(<DesignIcon kind="frame" design={solidDesign(size)} size="small" />);

    expect(container.querySelector("svg")).toHaveAttribute("width", expectedWidth);
  });

  it("draws the server's colors as they are, so new palettes work", () => {
    const { container } = render(<DesignIcon kind="frame" design={solidDesign(8, "#39FF14")} size="small" />);

    expect(container.querySelector("rect")).toHaveAttribute("fill", "#39FF14");
  });

  it.each(["url(https://example.com/#x)", "red", "#12345", "#GGGGGG", ""])(
    "never draws %j, which isn't a plain color",
    (notAColor) => {
      const { container } = render(
        <DesignIcon kind="frame" design={solidDesign(8, notAColor)} size="small" />,
      );

      expect(container.querySelectorAll("rect")).toHaveLength(0);
    },
  );

  it.each(["coin", "frame"] as const)("has an 8x8 default %s", (kind) => {
    const { pixels, colors } = DEFAULT_DESIGNS[kind];

    expect(pixels).toHaveLength(8);
    for (const row of pixels) {
      expect(row).toHaveLength(8);
      const letters = Array.from(row).filter((letter) => letter !== ".");
      expect(letters.every((letter) => letter in colors)).toBe(true);
    }
  });
});

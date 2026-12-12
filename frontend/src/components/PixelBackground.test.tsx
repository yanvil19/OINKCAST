import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PixelBackground } from "./PixelBackground";

function renderBackground(width: number, height: number) {
  type OnResize = (entries: { contentRect: { width: number; height: number } }[]) => void;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private readonly onResize: OnResize;

      constructor(onResize: OnResize) {
        this.onResize = onResize;
      }

      observe() {
        this.onResize([{ contentRect: { width, height } }]);
      }

      disconnect() {}
    },
  );
  const { container } = render(<PixelBackground />);
  return container.querySelector("svg")!;
}

describe("PixelBackground", () => {
  it.each([
    { viewport: 1200, height: 800, cell: 8, shapes: 9 },
    { viewport: 390, height: 800, cell: 5, shapes: 6 },
  ])("uses the same $cell px grid for its pattern and art", ({ viewport, height, cell, shapes }) => {
    const grid = renderBackground(viewport, height);

    expect(grid).toHaveAttribute("viewBox", `0 0 ${viewport / cell} ${height / cell}`);
    expect(grid.querySelector("pattern")).toHaveAttribute("width", "1");
    expect(grid.querySelector("pattern")).toHaveAttribute("height", "1");
    const art = grid.querySelectorAll("g[transform]");
    expect(art).toHaveLength(shapes);
    for (const shape of art) {
      expect(shape).toHaveAttribute("transform", expect.stringMatching(/^translate\(-?\d+ -?\d+\)$/));
      expect(shape.querySelector("path")).toHaveAttribute(
        "d",
        expect.stringMatching(/^(M\d+\.125 \d+\.125h0\.875v0\.875h-0\.875z)+$/),
      );
    }
  });
});

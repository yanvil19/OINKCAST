import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PixelArt } from "./PixelArt";

describe("PixelArt", () => {
  it("scales the picture by whole pixels and keeps the edges crisp", () => {
    const { container } = render(<PixelArt pixels={["##.", "#.."]} colors={{ "#": "fill-ink" }} scale={3} />);

    const picture = container.querySelector("svg");

    expect(picture).toHaveAttribute("width", "9");
    expect(picture).toHaveAttribute("height", "6");
    expect(picture).toHaveAttribute("shape-rendering", "crispEdges");
  });

  it("draws neighboring pixels of one color as one rectangle and skips see-through pixels", () => {
    const { container } = render(
      <PixelArt pixels={["##.o", "o..."]} colors={{ "#": "fill-ink", o: "fill-page" }} scale={1} />,
    );

    const rectangles = Array.from(container.querySelectorAll("rect")).map((rectangle) => ({
      x: rectangle.getAttribute("x"),
      y: rectangle.getAttribute("y"),
      width: rectangle.getAttribute("width"),
      color: rectangle.getAttribute("class"),
    }));

    expect(rectangles).toEqual([
      { x: "0", y: "0", width: "2", color: "fill-ink" },
      { x: "3", y: "0", width: "1", color: "fill-page" },
      { x: "0", y: "1", width: "1", color: "fill-page" },
    ]);
  });
});

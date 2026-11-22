import { describe, expect, it } from "vitest";

import {
  cardOffsetFor,
  directionOf,
  isFarEnoughToSwipe,
  isSidewaysDrag,
  isUpDownScroll,
  tiltFor,
} from "./swipeMath";

describe("swipeMath", () => {
  it("tells a sideways drag from a page scroll", () => {
    expect(isSidewaysDrag(12, 3)).toBe(true);
    expect(isSidewaysDrag(5, 0)).toBe(false);
    expect(isSidewaysDrag(12, 20)).toBe(false);
    expect(isUpDownScroll(3, 15)).toBe(true);
  });

  it("swipes only after a long enough drag, in the drag's direction", () => {
    expect(isFarEnoughToSwipe(-79)).toBe(false);
    expect(isFarEnoughToSwipe(-80)).toBe(true);
    expect(directionOf(-80)).toBe("left");
    expect(directionOf(80)).toBe("right");
  });

  it("follows the finger, but only a little where there is no card to go to", () => {
    expect(cardOffsetFor(100, true)).toBe(100);
    expect(cardOffsetFor(100, false)).toBe(25);
  });

  it("tilts the card the way it goes, up to 12 degrees", () => {
    expect(tiltFor(100)).toBe(5);
    expect(tiltFor(-100)).toBe(-5);
    expect(tiltFor(1_000)).toBe(12);
  });
});

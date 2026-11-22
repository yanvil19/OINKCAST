import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useEasedNumber } from "./useEasedNumber";

const GLIDE_START_TIME = 1000;

// The animation frames the hook asked for, run by hand with the time each test chooses.
let waitingFrames: FrameRequestCallback[] = [];

function runNextFrame(frameTime: number) {
  const frame = waitingFrames.shift();
  act(() => frame?.(frameTime));
}

function preferReducedMotion() {
  const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
  const deviceMatchMedia = window.matchMedia;
  window.matchMedia = (query: string) => ({
    ...deviceMatchMedia(query),
    matches: query === reducedMotionQuery,
  });
}

beforeEach(() => {
  waitingFrames = [];
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => waitingFrames.push(frame));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.spyOn(performance, "now").mockReturnValue(GLIDE_START_TIME);
});

describe("useEasedNumber", () => {
  it("shows the first number at once", () => {
    const { result } = renderHook(() => useEasedNumber(12_345));

    expect(result.current).toBe(12_345);
  });

  it("glides to a new number without dipping below where it started", () => {
    const { result, rerender } = renderHook(({ target }) => useEasedNumber(target), {
      initialProps: { target: 100 },
    });

    rerender({ target: 200 });
    // A frame's time can be a moment before the glide started.
    runNextFrame(GLIDE_START_TIME - 10);
    const numberAtStart = result.current;
    runNextFrame(GLIDE_START_TIME + 300);
    const numberOnTheWay = result.current;
    runNextFrame(GLIDE_START_TIME + 5000);

    expect(numberAtStart).toBe(100);
    expect(numberOnTheWay).toBeGreaterThan(100);
    expect(numberOnTheWay).toBeLessThan(200);
    expect(result.current).toBe(200);
  });

  it("jumps straight to a new number with reduced motion", () => {
    preferReducedMotion();
    const { result, rerender } = renderHook(({ target }) => useEasedNumber(target), {
      initialProps: { target: 100 },
    });

    rerender({ target: 200 });
    runNextFrame(GLIDE_START_TIME);

    expect(result.current).toBe(200);
  });
});

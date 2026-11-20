import { afterEach, describe, expect, it, vi } from "vitest";

import {
  MOVE_MS_BETWEEN_PARTS,
  PAINT_MS_PER_PART,
  paintThemeChange,
  planThemePaint,
  selectionBoxKeyframes,
  themePaintDurationMs,
  type Box,
} from "./themePaint";

const VIEWPORT = { width: 1280, height: 800 };
// The player asked for the whole effect to take 3 seconds.
const WHOLE_PAINT_MS = 3000;

function fullWidthBox(top: number, bottom: number): Box {
  return { left: 0, top, right: VIEWPORT.width, bottom };
}

// A short page that fits the screen: header, main section and footer.
const HEADER_BOX = fullWidthBox(0, 57);
const MAIN_BOX = fullWidthBox(57, 550);
const FOOTER_BOX = fullWidthBox(550, 800);

describe("planThemePaint", () => {
  it("changes the header, the main section and the footer one after another", () => {
    const strokes = planThemePaint([HEADER_BOX, MAIN_BOX, FOOTER_BOX], VIEWPORT);

    expect(strokes.map((stroke) => stroke.partIndex)).toEqual([0, 1, 2]);
    expect(strokes.map((stroke) => stroke.startMs)).toEqual([
      0,
      PAINT_MS_PER_PART + MOVE_MS_BETWEEN_PARTS,
      2 * (PAINT_MS_PER_PART + MOVE_MS_BETWEEN_PARTS),
    ]);
  });

  it("takes 3 seconds to change all three parts", () => {
    const strokes = planThemePaint([HEADER_BOX, MAIN_BOX, FOOTER_BOX], VIEWPORT);

    const durationMs = themePaintDurationMs(strokes);

    expect(durationMs).toBe(WHOLE_PAINT_MS);
  });

  it("drags the cursor from each part's top-left corner to its bottom-right corner", () => {
    const strokes = planThemePaint([HEADER_BOX, MAIN_BOX, FOOTER_BOX], VIEWPORT);

    const mainStroke = strokes[1];

    expect(mainStroke?.cursorFrom).toEqual({ x: 0, y: 57 });
    expect(mainStroke?.cursorTo).toEqual({ x: VIEWPORT.width, y: 550 });
  });

  it("drags all the way to the window's corner, past where the cursor fits", () => {
    const strokes = planThemePaint([FOOTER_BOX], VIEWPORT);

    const footerStroke = strokes[0];

    expect(footerStroke?.cursorTo).toEqual({ x: VIEWPORT.width, y: VIEWPORT.height });
  });

  it("skips parts scrolled off the screen and drags over only the visible area of the others", () => {
    // Scrolled down a long page: the header is above the screen and the footer below it.
    const scrolledHeader = fullWidthBox(-400, -343);
    const scrolledMain = fullWidthBox(-343, 1500);
    const scrolledFooter = fullWidthBox(1500, 1750);

    const strokes = planThemePaint([scrolledHeader, scrolledMain, scrolledFooter], VIEWPORT);

    expect(strokes).toHaveLength(1);
    expect(strokes[0]?.partIndex).toBe(1);
    expect(strokes[0]?.startMs).toBe(0);
    expect(strokes[0]?.cursorFrom).toEqual({ x: 0, y: 0 });
    expect(strokes[0]?.cursorTo).toEqual({ x: VIEWPORT.width, y: VIEWPORT.height });
  });
});

describe("selectionBoxKeyframes", () => {
  it("pins the selection box at the drag's start and stretches it over the whole part", () => {
    const [mainStroke] = planThemePaint([MAIN_BOX], VIEWPORT);
    if (mainStroke === undefined) {
      throw new Error("Expected a stroke for the main section.");
    }

    const keyframes = selectionBoxKeyframes(mainStroke);

    expect(keyframes).toEqual([
      { transform: "translate(0px, 57px)", width: "0px", height: "0px" },
      { transform: "translate(0px, 57px)", width: "1280px", height: "493px" },
    ]);
  });
});

describe("paintThemeChange", () => {
  afterEach(() => {
    document.body.replaceChildren();
    Reflect.deleteProperty(document, "startViewTransition");
    Reflect.deleteProperty(document.documentElement, "animate");
  });

  it("switches the theme at once when the browser has no view transitions", () => {
    const switchTheme = vi.fn();

    paintThemeChange(switchTheme);

    expect(switchTheme).toHaveBeenCalledOnce();
  });

  it("switches the theme at once for players who turn off animations", () => {
    addPaintablePage();
    const startViewTransition = fakeViewTransitions();
    fakeReducedMotion();
    const switchTheme = vi.fn();

    paintThemeChange(switchTheme);

    expect(switchTheme).toHaveBeenCalledOnce();
    expect(startViewTransition).not.toHaveBeenCalled();
  });

  it("switches each part, drags a selection box and moves the cursor when the browser can", async () => {
    addPaintablePage();
    const startViewTransition = fakeViewTransitions();
    const animate = vi.fn();
    document.documentElement.animate = animate;
    const switchTheme = vi.fn();

    paintThemeChange(switchTheme);
    await vi.waitFor(() => expect(animate).toHaveBeenCalled());

    expect(startViewTransition).toHaveBeenCalledOnce();
    expect(switchTheme).toHaveBeenCalledOnce();
    const animatedPseudoElements = animate.mock.calls.map((call) => call[1].pseudoElement);
    expect(animatedPseudoElements).toEqual([
      "::view-transition-new(theme-paint-part-0)",
      "::view-transition-group(theme-paint-selection-box)",
      "::view-transition-new(theme-paint-part-1)",
      "::view-transition-group(theme-paint-selection-box)",
      "::view-transition-new(theme-paint-part-2)",
      "::view-transition-group(theme-paint-selection-box)",
      "::view-transition-group(theme-paint-cursor)",
      "::view-transition-old(theme-paint-cursor)",
    ]);
  });

  it("shows a part's new colors only when the cursor reaches its bottom-right corner", async () => {
    addPaintablePage();
    fakeViewTransitions();
    const animate = vi.fn();
    document.documentElement.animate = animate;

    paintThemeChange(() => {});
    await vi.waitFor(() => expect(animate).toHaveBeenCalled());

    const [keyframes, options] = animate.mock.calls[0] ?? [];
    expect(keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }]);
    expect(options).toMatchObject({
      pseudoElement: "::view-transition-new(theme-paint-part-0)",
      delay: 0,
      duration: PAINT_MS_PER_PART,
      easing: "step-end",
    });
  });

  it("cleans up the page once the paint is over", async () => {
    addPaintablePage();
    fakeViewTransitions();
    document.documentElement.animate = vi.fn();

    paintThemeChange(() => {});
    await vi.waitFor(() => expect(document.documentElement).not.toHaveClass("theme-painting"));

    const namedElements = document.querySelectorAll("[style*='view-transition-name']");
    expect(namedElements).toHaveLength(0);
  });
});

/** The parts that AppLayout marks for the paint, on screen, and the waiting cursor and selection box. */
function addPaintablePage(): void {
  const partBoxes = [HEADER_BOX, MAIN_BOX, FOOTER_BOX];
  for (const partBox of partBoxes) {
    const part = document.createElement("div");
    part.dataset.themePaintPart = "";
    part.getBoundingClientRect = () => toDomRect(partBox);
    document.body.append(part);
  }

  const cursor = document.createElement("div");
  cursor.dataset.themePaintCursor = "";
  document.body.append(cursor);

  const selectionBox = document.createElement("div");
  selectionBox.dataset.themePaintSelectionBox = "";
  document.body.append(selectionBox);

  window.innerWidth = VIEWPORT.width;
  window.innerHeight = VIEWPORT.height;
}

function toDomRect(box: Box): DOMRect {
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  return { ...box, x: box.left, y: box.top, width, height, toJSON: () => box };
}

/**
 * jsdom has no view transitions. This stand-in runs the theme switch at once and says the
 * effect is ready and finished straight away.
 */
function fakeViewTransitions() {
  const startViewTransition = vi.fn(
    (callbackOptions?: ViewTransitionUpdateCallback | StartViewTransitionOptions) => {
      if (typeof callbackOptions === "function") {
        void callbackOptions();
      }
      const transition: ViewTransition = {
        ready: Promise.resolve(),
        finished: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
        types: new Set() as ViewTransitionTypeSet,
        skipTransition: () => {},
      };
      return transition;
    },
  );
  document.startViewTransition = startViewTransition;
  return startViewTransition;
}

function fakeReducedMotion(): void {
  const realMatchMedia = window.matchMedia;
  window.matchMedia = (query: string) => {
    if (query === "(prefers-reduced-motion: reduce)") {
      return { ...realMatchMedia(query), matches: true };
    }
    return realMatchMedia(query);
  };
}

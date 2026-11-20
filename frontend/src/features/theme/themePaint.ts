/**
 * The theme paint (STYLES.md section 10). When a player picks a theme that changes the colors,
 * the pig cursor changes the header, then the main section, then the footer, instead of the
 * whole page at once. For each part it drags a selection box, like on a desktop, from the
 * top-left to the bottom-right corner. When it gets there, the part switches to the new colors,
 * like letting go of the mouse.
 *
 * How it works, with the browser's View Transitions API:
 * 1. The browser takes a picture of each part in the old theme, and of the cursor and its
 *    selection box, which only exist in the old pictures: they move over the old colors.
 * 2. The theme switches underneath, and the browser takes pictures of the new theme.
 * 3. styles/index.css turns off the browser's own cross-fade. We keep each part's new picture
 *    hidden until the cursor reaches the part's bottom-right corner, and move the cursor's
 *    picture and stretch the selection box's picture along the way.
 *
 * Each part needs its own background (bg-page), or its pictures would be see-through.
 * Browsers without View Transitions, and players who turn off animations, get the instant switch.
 */

// Three parts: 3 x 800 + 2 x 250 + 100 = 3000ms in total (STYLES.md section 10).
export const PAINT_MS_PER_PART = 800;
export const MOVE_MS_BETWEEN_PARTS = 250;
const CURSOR_FADE_MS = 100;
// The cursor's drag and the selection box use the same easing, so the box's corner stays on
// the cursor's tip.
const DRAG_EASING = "ease-in-out";
const MOVE_EASING = "ease-in-out";

// AppLayout marks the header, main section and footer with data-theme-paint-part.
const PART_SELECTOR = "[data-theme-paint-part]";
const CURSOR_SELECTOR = "[data-theme-paint-cursor]";
const SELECTION_BOX_SELECTOR = "[data-theme-paint-selection-box]";
// styles/index.css uses this class and the selection box's name: keep them in sync.
const PAINTING_CLASS = "theme-painting";
const CURSOR_TRANSITION_NAME = "theme-paint-cursor";
const SELECTION_BOX_TRANSITION_NAME = "theme-paint-selection-box";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

// A part's new picture: see-through (showing the old picture below it), then fully shown.
const SWITCH_AT_DRAG_END_KEYFRAMES: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

/** A rectangle's edges, in pixels. A DOMRect fits this too. */
export type Box = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type Point = {
  x: number;
  y: number;
};

export type Size = {
  width: number;
  height: number;
};

/** The cursor's drag over one part. */
export type PaintStroke = {
  /** Which part: its position in the list given to planThemePaint. */
  partIndex: number;
  /**
   * Where the cursor's tip starts and ends its drag, in viewport coordinates: the corners of
   * the part's on-screen area. At the end the cursor itself hangs past the window's edge,
   * so the selection box can cover the whole part.
   */
  cursorFrom: Point;
  cursorTo: Point;
  /** When the drag starts, in milliseconds from the start of the effect. */
  startMs: number;
};

// The paint in progress. A paint that gets interrupted by a newer one must not clean up after it.
let runningTransition: ViewTransition | null = null;

/**
 * Plan one drag per part that's on screen, in page order, one after another.
 * Parts scrolled out of view are left out: they switch without being seen.
 */
export function planThemePaint(partBoxes: Box[], viewport: Size): PaintStroke[] {
  const strokes: PaintStroke[] = [];
  let nextStartMs = 0;

  for (const [partIndex, partBox] of partBoxes.entries()) {
    const visibleBox = {
      left: Math.max(partBox.left, 0),
      top: Math.max(partBox.top, 0),
      right: Math.min(partBox.right, viewport.width),
      bottom: Math.min(partBox.bottom, viewport.height),
    };
    const isOnScreen = visibleBox.right > visibleBox.left && visibleBox.bottom > visibleBox.top;
    if (!isOnScreen) {
      continue;
    }

    strokes.push({
      partIndex,
      cursorFrom: { x: visibleBox.left, y: visibleBox.top },
      cursorTo: { x: visibleBox.right, y: visibleBox.bottom },
      startMs: nextStartMs,
    });
    nextStartMs += PAINT_MS_PER_PART + MOVE_MS_BETWEEN_PARTS;
  }

  return strokes;
}

/** How long the whole effect takes, including the cursor fading out at the end. */
export function themePaintDurationMs(strokes: PaintStroke[]): number {
  const lastStroke = strokes.at(-1);
  if (lastStroke === undefined) {
    return 0;
  }
  return lastStroke.startMs + PAINT_MS_PER_PART + CURSOR_FADE_MS;
}

/**
 * Switch the theme with the pig cursor changing the page part by part, or at once where that
 * isn't possible. `switchTheme` must only change the theme: the browser takes the new pictures
 * as soon as it returns.
 */
export function paintThemeChange(switchTheme: () => void): void {
  const cursor = document.querySelector<HTMLElement>(CURSOR_SELECTOR);
  const selectionBox = document.querySelector<HTMLElement>(SELECTION_BOX_SELECTOR);
  if (!canPaintThemeChange() || cursor === null || selectionBox === null) {
    switchTheme();
    return;
  }

  const parts = Array.from(document.querySelectorAll<HTMLElement>(PART_SELECTOR));
  const strokes = planThemePaint(
    parts.map((part) => part.getBoundingClientRect()),
    { width: window.innerWidth, height: window.innerHeight },
  );
  if (strokes.length === 0) {
    switchTheme();
    return;
  }

  for (const [partIndex, part] of parts.entries()) {
    part.style.setProperty("view-transition-name", partTransitionName(partIndex));
  }
  cursor.style.setProperty("view-transition-name", CURSOR_TRANSITION_NAME);
  selectionBox.style.setProperty("view-transition-name", SELECTION_BOX_TRANSITION_NAME);

  const transition = document.startViewTransition(() => {
    switchTheme();
    // The cursor and the selection box stay out of the new pictures. They move over the old
    // colors, so they keep the old theme's look.
    cursor.style.removeProperty("view-transition-name");
    selectionBox.style.removeProperty("view-transition-name");
    document.documentElement.classList.add(PAINTING_CLASS);
  });
  runningTransition = transition;

  transition.ready.then(
    () => animatePaint(strokes),
    () => {
      // The browser skipped the effect (a newer paint started, or the tab was hidden).
      // The theme has still switched, so there's nothing left to do here.
    },
  );

  transition.finished.finally(() => {
    if (runningTransition !== transition) {
      return;
    }
    runningTransition = null;
    document.documentElement.classList.remove(PAINTING_CLASS);
    for (const part of parts) {
      part.style.removeProperty("view-transition-name");
    }
  });
}

function canPaintThemeChange(): boolean {
  const browserHasViewTransitions = typeof document.startViewTransition === "function";
  if (!browserHasViewTransitions) {
    return false;
  }

  const playerWantsLessMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches;
  return !playerWantsLessMotion;
}

function partTransitionName(partIndex: number): string {
  return `theme-paint-part-${partIndex}`;
}

/** Start the color switches, the selection boxes and the cursor's trip. Runs once the browser has both sets of pictures. */
function animatePaint(strokes: PaintStroke[]): void {
  const page = document.documentElement;

  for (const stroke of strokes) {
    page.animate(SWITCH_AT_DRAG_END_KEYFRAMES, {
      pseudoElement: `::view-transition-new(${partTransitionName(stroke.partIndex)})`,
      delay: stroke.startMs,
      duration: PAINT_MS_PER_PART,
      // Hidden for the whole drag, then shown at once when the cursor reaches the corner.
      easing: "step-end",
      fill: "both",
    });

    page.animate(selectionBoxKeyframes(stroke), {
      pseudoElement: `::view-transition-group(${SELECTION_BOX_TRANSITION_NAME})`,
      delay: stroke.startMs,
      duration: PAINT_MS_PER_PART,
      easing: DRAG_EASING,
      // No fill: between drags the box goes back to its waiting spot off screen, so it
      // disappears when a drag ends, like letting go of the mouse.
    });
  }

  const totalMs = themePaintDurationMs(strokes);
  page.animate(cursorTripKeyframes(strokes, totalMs), {
    pseudoElement: `::view-transition-group(${CURSOR_TRANSITION_NAME})`,
    duration: totalMs,
    fill: "both",
  });
  page.animate(cursorFadeKeyframes(totalMs), {
    pseudoElement: `::view-transition-old(${CURSOR_TRANSITION_NAME})`,
    duration: totalMs,
    fill: "both",
  });
}

/**
 * The selection box for one drag, like dragging over files on a desktop or units in a strategy
 * game. It stays pinned at the drag's start, and its far corner follows the cursor's tip.
 * styles/index.css draws its border and fill.
 */
export function selectionBoxKeyframes(stroke: PaintStroke): Keyframe[] {
  const dragWidth = stroke.cursorTo.x - stroke.cursorFrom.x;
  const dragHeight = stroke.cursorTo.y - stroke.cursorFrom.y;
  const pinnedCorner = translate(stroke.cursorFrom);

  return [
    { transform: pinnedCorner, width: "0px", height: "0px" },
    { transform: pinnedCorner, width: `${dragWidth}px`, height: `${dragHeight}px` },
  ];
}

/** The cursor's trip: drag over each part, then a quick move to the next part's top-left corner. */
function cursorTripKeyframes(strokes: PaintStroke[], totalMs: number): Keyframe[] {
  const keyframes: Keyframe[] = [];
  let lastSpot: Point = { x: 0, y: 0 };

  for (const stroke of strokes) {
    const dragEndMs = stroke.startMs + PAINT_MS_PER_PART;
    keyframes.push({
      offset: stroke.startMs / totalMs,
      transform: translate(stroke.cursorFrom),
      easing: DRAG_EASING,
    });
    keyframes.push({
      offset: dragEndMs / totalMs,
      transform: translate(stroke.cursorTo),
      easing: MOVE_EASING,
    });
    lastSpot = stroke.cursorTo;
  }

  // Wait at the last spot while fading out.
  keyframes.push({ offset: 1, transform: translate(lastSpot) });
  return keyframes;
}

function cursorFadeKeyframes(totalMs: number): Keyframe[] {
  const fadeShare = CURSOR_FADE_MS / totalMs;
  return [
    { offset: 0, opacity: 0 },
    { offset: fadeShare, opacity: 1 },
    { offset: 1 - fadeShare, opacity: 1 },
    { offset: 1, opacity: 0 },
  ];
}

function translate(spot: Point): string {
  return `translate(${spot.x}px, ${spot.y}px)`;
}

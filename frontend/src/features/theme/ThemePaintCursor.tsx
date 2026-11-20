import { PiggyFace } from "../../components/PiggyFace";
import { PixelArt } from "../../components/PixelArt";

// A classic arrow pointer. "#" is the Ink body and "o" the Page-colored outline, which keeps it
// visible over both themes while it paints. The tip is the top-left pixel.
const ARROW_PIXELS = [
  "o..........",
  "oo.........",
  "o#o........",
  "o##o.......",
  "o###o......",
  "o####o.....",
  "o#####o....",
  "o######o...",
  "o#######o..",
  "o########o.",
  "o#####ooooo",
  "o##o##o....",
  "o#o.o##o...",
  "oo..o##o...",
  ".....o##o..",
  ".....o##o..",
  "......oo...",
];

const ARROW_COLORS = { "#": "fill-ink", o: "fill-page" };
const PIXEL_SCALE = 2;

/**
 * The pig cursor that paints a new theme over the page (themePaint.ts, STYLES.md section 10):
 * an arrow pointer with a piggy badge, like a name tag, and the selection box it drags.
 * Both elements wait off screen. What players see are their pictures in the theme paint,
 * which themePaint.ts moves and stretches. Decorative only.
 */
export function ThemePaintCursor() {
  return (
    <>
      {/* Empty on purpose: styles/index.css draws the box's border and fill on its picture's
          frame, so the border stays 1px however far themePaint.ts stretches it. */}
      <div
        data-theme-paint-selection-box
        aria-hidden="true"
        className="pointer-events-none fixed -top-40 -left-40"
      />
      <div
        data-theme-paint-cursor
        aria-hidden="true"
        className="pointer-events-none fixed -top-40 -left-40 size-16"
      >
        <PixelArt
          pixels={ARROW_PIXELS}
          colors={ARROW_COLORS}
          scale={PIXEL_SCALE}
          className="absolute top-0 left-0"
        />
        {/* The Page-colored ring keeps the badge visible over an Ink-colored area, like the arrow's outline. */}
        <span className="absolute top-6 left-6 rounded-lg rounded-tl-sm bg-ink p-1.5 text-page ring-2 ring-page">
          <PiggyFace scale={PIXEL_SCALE} className="block" />
        </span>
      </div>
    </>
  );
}

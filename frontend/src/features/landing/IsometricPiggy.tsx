import { PixelArt } from "../../components/PixelArt";
import { ISOMETRIC_PIGGY_PIXELS } from "./isometricPiggyPixels";

// Monochrome theme tokens (STYLES.md section 8): the shades follow the light and dark themes.
const ISOMETRIC_PIGGY_COLORS = {
  "#": "fill-ink",
  o: "fill-page",
  "-": "fill-line",
  "=": "fill-line-strong",
  s: "fill-line",
};

// Drawn at 6 screen pixels per art pixel, and shown at 4 on phones: whole numbers both times,
// so the pixels stay crisp (STYLES.md section 5). The art is 67 pixels wide.
const PIGGY_SCALE = 6;
const PIGGY_SIZE_CLASSES = "h-auto w-67 sm:w-100.5";

/** The landing page's big isometric piggy bank. Decorative only. */
export function IsometricPiggy() {
  return (
    <PixelArt
      pixels={ISOMETRIC_PIGGY_PIXELS}
      colors={ISOMETRIC_PIGGY_COLORS}
      scale={PIGGY_SCALE}
      className={PIGGY_SIZE_CLASSES}
    />
  );
}

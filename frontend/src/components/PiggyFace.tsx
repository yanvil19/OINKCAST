import { PixelArt } from "./PixelArt";

// The pixel piggy's face (STYLES.md section 8): ears, two eyes, and a big snout with two
// nostrils. "#" is the face. The see-through pixels (eyes and snout) show what's behind it.
const PIGGY_FACE_PIXELS = [
  "..##......##..",
  ".###......###.",
  ".############.",
  "##.########.##",
  "#.#.######.#.#",
  "##############",
  "#####....#####",
  "####.#..#.####",
  "####.#..#.####",
  "#####....#####",
  ".############.",
  "...########...",
];

// The face takes the text color (e.g. text-ink), so it follows the theme like the text.
const PIGGY_FACE_COLORS = { "#": "fill-current" };

type Props = {
  /** Screen pixels per art pixel, a whole number (STYLES.md section 5). */
  scale: number;
  className?: string;
};

/** The pixel piggy's face, next to the logo and on the theme paint cursor. Decorative only. */
export function PiggyFace({ scale, className }: Props) {
  return (
    <PixelArt pixels={PIGGY_FACE_PIXELS} colors={PIGGY_FACE_COLORS} scale={scale} className={className} />
  );
}

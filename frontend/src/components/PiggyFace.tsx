import { PixelArt } from "./PixelArt";

/** The piggy's look (STYLES.md section 8): happy by default, sleepy while loading, sad when broke. */
export type PiggyMood = "happy" | "sleepy" | "sad";

// The pixel piggy's face (STYLES.md section 8): ears, two eyes, and a big snout with two
// nostrils. "#" is the face. The see-through pixels (eyes and snout) show what's behind it.
// Rows 3 and 4 hold the eyes, which change with the mood.
const EARS_AND_FOREHEAD = ["..##......##..", ".###......###.", ".############."];
const SNOUT_AND_CHIN = [
  "##############",
  "#####....#####",
  "####.#..#.####",
  "####.#..#.####",
  "#####....#####",
  ".############.",
  "...########...",
];

const EYES_BY_MOOD: Record<PiggyMood, string[]> = {
  happy: ["##.########.##", "#.#.######.#.#"],
  // Closed eyes: a flat line.
  sleepy: ["##############", "#...######...#"],
  // Droopy eyes: the inner corners sit higher than the outer ones.
  sad: ["###.######.###", "#..########..#"],
};

// The face takes the text color (e.g. text-ink), so it follows the theme like the text.
const PIGGY_FACE_COLORS = { "#": "fill-current" };

type Props = {
  /** Screen pixels per art pixel, a whole number (STYLES.md section 5). */
  scale: number;
  mood?: PiggyMood;
  className?: string;
};

/** The pixel piggy's face, next to the logo, on the theme paint cursor and in the mascot moments. Decorative only. */
export function PiggyFace({ scale, mood = "happy", className }: Props) {
  const pixels = [...EARS_AND_FOREHEAD, ...EYES_BY_MOOD[mood], ...SNOUT_AND_CHIN];
  return <PixelArt pixels={pixels} colors={PIGGY_FACE_COLORS} scale={scale} className={className} />;
}

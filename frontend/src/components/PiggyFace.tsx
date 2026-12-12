import { PixelArt } from "./PixelArt";

/**
 * The piggy's look (STYLES.md section 8): happy by default, sleepy while loading (and for a
 * blink), sad when broke or after a loss, cheering after a win.
 */
export type PiggyMood = "happy" | "sleepy" | "sad" | "cheering";

// The pixel piggy's face (STYLES.md section 8): ears, two eyes, and a big snout with two
// nostrils. "#" is the face. The see-through pixels (eyes and snout) show what's behind it.
// Rows 3 to 5 hold the forehead and the eyes, which change with the mood.
const EARS = ["..##......##..", ".###......###."];
const FOREHEAD = ".############.";
const SNOUT_AND_CHIN = [
  "##############",
  "#####....#####",
  "####.#..#.####",
  "####.#..#.####",
  "#####....#####",
  ".############.",
  "...########...",
];

const FOREHEAD_AND_EYES_BY_MOOD: Record<PiggyMood, string[]> = {
  happy: [FOREHEAD, "##.########.##", "#.#.######.#.#"],
  // Closed eyes: a flat line.
  sleepy: [FOREHEAD, "##############", "#...######...#"],
  // Droopy eyes: the inner corners sit higher than the outer ones.
  sad: [FOREHEAD, "###.######.###", "#..########..#"],
  // Eyes squeezed shut with joy, "> <". They're taller than the others, so they start in the forehead.
  cheering: [".#.########.#.", "###.######.###", "##.########.##"],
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
  const pixels = [...EARS, ...FOREHEAD_AND_EYES_BY_MOOD[mood], ...SNOUT_AND_CHIN];
  return <PixelArt pixels={pixels} colors={PIGGY_FACE_COLORS} scale={scale} className={className} />;
}

/** A happy piggy with a brief blink. The open eyes stay visible with reduced motion. */
export function BlinkingPiggyFace({ scale }: Pick<Props, "scale">) {
  return (
    <span className="relative block">
      <PiggyFace scale={scale} className="block motion-safe:animate-piggy-eyes-open" />
      <PiggyFace
        scale={scale}
        mood="sleepy"
        className="absolute inset-0 opacity-0 motion-safe:animate-piggy-eyes-shut"
      />
    </span>
  );
}

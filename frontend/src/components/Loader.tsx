import { PiggyFace } from "./PiggyFace";
import { PixelArt } from "./PixelArt";

// Two pixel "z" letters floating above the sleeping piggy.
const BIG_Z_PIXELS = ["#####", "...#.", "..#..", ".#...", "#####"];
const SMALL_Z_PIXELS = ["####", "..#.", ".#..", "####"];
const Z_COLORS = { "#": "fill-current" };

const PIGGY_SCALE = 4;
const Z_SCALE = 2;

export const WAKING_UP_MESSAGE = "Piggy is waking up...";

type Props = {
  message?: string;
};

/**
 * The sleepy piggy with a message (STYLES.md section 7, `Loader`): "Piggy is waking up..." by
 * default. The z letters pulse gently, and stand still for players who turn off animations.
 */
export function Loader({ message = WAKING_UP_MESSAGE }: Props) {
  return (
    <div role="status" className="flex items-center gap-4">
      <div aria-hidden="true" className="relative shrink-0 pt-4 pr-4 text-ink">
        <PiggyFace scale={PIGGY_SCALE} mood="sleepy" className="block" />
        <div className="absolute top-0 right-0 flex items-start gap-1 text-ink-faint motion-safe:animate-pulse">
          <PixelArt pixels={SMALL_Z_PIXELS} colors={Z_COLORS} scale={Z_SCALE} className="mt-2" />
          <PixelArt pixels={BIG_Z_PIXELS} colors={Z_COLORS} scale={Z_SCALE} />
        </div>
      </div>
      <p className="font-medium text-ink">{message}</p>
    </div>
  );
}

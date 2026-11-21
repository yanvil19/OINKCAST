import { coinArtFromPixels, DEFAULT_COIN_COLORS, DEFAULT_COIN_PIXELS, type CoinPixels } from "./coinArt";
import { PixelArt } from "./PixelArt";

/** About how big the coin is drawn on screen. */
export type CoinIconSize = "small" | "medium" | "large";

// The largest size in screen pixels. The coin is drawn at the biggest whole-number scale that
// fits, so its pixels stay crisp (STYLES.md section 5): a 6x6 design is 18px small, the 10x10
// default coin 20px.
const TARGET_PIXELS: Record<CoinIconSize, number> = {
  small: 20,
  medium: 40,
  large: 96,
};

type Props = {
  /** The room's coin design, or null for the default coin. */
  coin: CoinPixels | null;
  size: CoinIconSize;
  className?: string;
};

/** A coin: the room's design, or the default coin (STYLES.md section 7, `CoinIcon`). Decorative only. */
export function CoinIcon({ coin, size, className }: Props) {
  if (coin === null) {
    const scale = scaleToFit(DEFAULT_COIN_PIXELS.length, size);
    return (
      <PixelArt
        pixels={DEFAULT_COIN_PIXELS}
        colors={DEFAULT_COIN_COLORS}
        scale={scale}
        className={className}
      />
    );
  }

  const coinArt = coinArtFromPixels(coin);
  const scale = scaleToFit(coin.size, size);
  return <PixelArt pixels={coinArt.rows} colors={coinArt.colors} scale={scale} className={className} />;
}

function scaleToFit(gridSize: number, size: CoinIconSize): number {
  return Math.max(1, Math.floor(TARGET_PIXELS[size] / gridSize));
}

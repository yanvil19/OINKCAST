import { DesignIcon, type DesignIconSize } from "./DesignIcon";
import type { PixelDesign } from "./pixelDesign";

type Props = {
  /** The room's coin design, or null for the default coin. */
  coin: PixelDesign | null;
  size: DesignIconSize;
  className?: string;
};

/** A coin: the room's design, or the default coin (STYLES.md section 7, `CoinIcon`). Decorative only. */
export function CoinIcon({ coin, size, className }: Props) {
  return <DesignIcon kind="coin" design={coin} size={size} className={className} />;
}

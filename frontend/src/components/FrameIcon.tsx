import { DesignIcon, type DesignIconSize } from "./DesignIcon";
import type { PixelDesign } from "./pixelDesign";

type Props = {
  /** The player's frame, or null for the default frame. */
  frame: PixelDesign | null;
  size: DesignIconSize;
  className?: string;
};

/**
 * A player's frame: the picture they drew, or the default piggy (STYLES.md section 7,
 * `FrameIcon`). Its containing link or surrounding text provides the accessible name.
 */
export function FrameIcon({ frame, size, className }: Props) {
  return <DesignIcon kind="frame" design={frame} size={size} className={className} />;
}

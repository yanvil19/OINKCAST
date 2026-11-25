import { DEFAULT_DESIGNS, type DesignKind } from "./defaultDesigns";
import { DesignArt } from "./DesignArt";
import { PixelArt } from "./PixelArt";
import type { PixelDesign } from "./pixelDesign";

/** About how big the design is drawn on screen. */
export type DesignIconSize = "small" | "medium" | "large";

// The largest size in screen pixels. A design is drawn at the biggest whole-number scale that
// fits, so its pixels stay crisp (STYLES.md section 5): an 8x8 design is 24px small, a 10x10
// one 20px.
const TARGET_PIXELS: Record<DesignIconSize, number> = {
  small: 24,
  medium: 40,
  large: 96,
};

type Props = {
  kind: DesignKind;
  /** The design a player drew, or null for the default one. */
  design: PixelDesign | null;
  size: DesignIconSize;
  className?: string;
};

/** A pixel design of any size, or the default one of its kind (STYLES.md section 7). Decorative only. */
export function DesignIcon({ kind, design, size, className }: Props) {
  if (design === null) {
    const defaultDesign = DEFAULT_DESIGNS[kind];
    return (
      <PixelArt
        pixels={defaultDesign.pixels}
        colors={defaultDesign.colors}
        scale={scaleToFit(defaultDesign.pixels.length, size)}
        className={className}
      />
    );
  }
  return <DesignArt design={design} scale={scaleToFit(design.size, size)} className={className} />;
}

function scaleToFit(gridSize: number, size: DesignIconSize): number {
  return Math.max(1, Math.floor(TARGET_PIXELS[size] / gridSize));
}

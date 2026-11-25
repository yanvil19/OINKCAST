import type { DesignKind } from "../../components/defaultDesigns";
import { DesignIcon } from "../../components/DesignIcon";
import type { PixelDesign } from "../../components/pixelDesign";

type Props = {
  kind: DesignKind;
  /** The design to look at, or null for the default one. */
  design: PixelDesign | null;
  caption?: string;
};

/**
 * A coin or frame to review, on White and on Coin Ink, the same in both themes (STYLES.md
 * section 9). Players see designs on light and dark pages, and a drawing in White or Ink hides
 * on one of them.
 */
export function ReviewDesign({ kind, design, caption }: Props) {
  return (
    <figure className="w-fit shrink-0 space-y-2">
      <div className="flex overflow-hidden rounded-xl border border-line">
        <div className="flex size-28 items-center justify-center bg-coin-white">
          <DesignIcon kind={kind} design={design} size="large" />
        </div>
        <div className="flex size-28 items-center justify-center bg-coin-ink">
          <DesignIcon kind={kind} design={design} size="large" />
        </div>
      </div>
      {caption !== undefined && <figcaption className="mono-label text-ink-faint">{caption}</figcaption>}
    </figure>
  );
}

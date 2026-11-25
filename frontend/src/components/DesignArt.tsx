import { findColorRuns } from "./colorRuns";
import { designRows, type PixelDesign } from "./pixelDesign";

type Props = {
  design: PixelDesign;
  /** Screen pixels per design pixel. Whole numbers only, so the edges stay crisp (STYLES.md section 5). */
  scale: number;
  className?: string;
};

/**
 * A design a player drew, as an SVG with crisp edges. Its colors come from the server and look
 * the same in both themes (STYLES.md section 9). Decorative only.
 */
export function DesignArt({ design, scale, className }: Props) {
  return (
    <svg
      aria-hidden="true"
      width={design.size * scale}
      height={design.size * scale}
      viewBox={`0 0 ${design.size} ${design.size}`}
      shapeRendering="crispEdges"
      className={className}
    >
      {findColorRuns(designRows(design)).map((run) => (
        <rect key={`${run.x}-${run.y}`} x={run.x} y={run.y} width={run.length} height={1} fill={run.color} />
      ))}
    </svg>
  );
}

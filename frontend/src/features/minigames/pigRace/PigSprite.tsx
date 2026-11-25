import { useMemo } from "react";

import { PixelArt } from "../../../components/PixelArt";
import { pigColors } from "../pigs/pigPixels";
import { drawPig, type PigPose } from "./drawPig";
import type { PigLooks } from "./pigTraits";

type Props = {
  looks: PigLooks;
  pose?: PigPose;
  /** Screen pixels per art pixel. */
  scale: number;
  className?: string;
};

/** A pig in pixel art (drawPig). Decorative: the text next to it names and describes the pig. */
export function PigSprite({ looks, pose = "standing", scale, className }: Props) {
  const pixels = useMemo(() => drawPig(looks, pose), [looks, pose]);
  const colors = useMemo(() => pigColors(looks), [looks]);
  return <PixelArt pixels={pixels} colors={colors} scale={scale} className={className} />;
}

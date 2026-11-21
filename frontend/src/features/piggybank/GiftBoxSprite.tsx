import { PixelArt } from "../../components/PixelArt";

// The gift box (STYLES.md section 8): a monochrome pixel box with a ribbon and a bow, drawn in
// the text color so it follows the theme. "#" is the outline and ribbon, "." is see-through.
const BOW_PIXELS = ["..###.....###..", ".#...#...#...#.", ".#....#.#....#.", "..####.#.####.."];
const LID_PIXELS = ["###############", "#......#......#", "###############"];
const BOX_PIXELS = [
  ".#.....#.....#.",
  ".#.....#.....#.",
  ".#.....#.....#.",
  ".#.....#.....#.",
  ".#.....#.....#.",
  ".#############.",
];

const SPRITE_COLORS = { "#": "fill-current" };

type Props = {
  scale: number;
  /** Ready to open: the whole box wiggles. */
  isReady: boolean;
  /** Just opened: the lid and bow pop up. */
  isOpen: boolean;
};

/** The daily gift box sprite. Decorative: the text next to it says whether it's ready. */
export function GiftBoxSprite({ scale, isReady, isOpen }: Props) {
  let boxAnimation = "";
  if (isReady) {
    boxAnimation = "motion-safe:animate-gift-wiggle";
  }

  let lidAnimation = "";
  if (isOpen) {
    lidAnimation = "motion-safe:animate-gift-pop";
  }

  return (
    <div className={`flex origin-bottom flex-col items-center text-ink ${boxAnimation}`}>
      <div className={`origin-bottom-left ${lidAnimation}`}>
        <PixelArt
          pixels={[...BOW_PIXELS, ...LID_PIXELS]}
          colors={SPRITE_COLORS}
          scale={scale}
          className="block"
        />
      </div>
      <PixelArt pixels={BOX_PIXELS} colors={SPRITE_COLORS} scale={scale} className="block" />
    </div>
  );
}

import { PixelArt } from "./PixelArt";

// An 8 by 8 pixel ring, with a filled middle when chosen.
const EMPTY_RADIO_PIXELS = [
  "..####..",
  ".#....#.",
  "#......#",
  "#......#",
  "#......#",
  "#......#",
  ".#....#.",
  "..####..",
];
const CHOSEN_RADIO_PIXELS = [
  "..####..",
  ".#....#.",
  "#..##..#",
  "#.####.#",
  "#.####.#",
  "#..##..#",
  ".#....#.",
  "..####..",
];
const RADIO_COLORS = { "#": "fill-current" };
const RADIO_SCALE = 2;

type Props = {
  isChosen: boolean;
  className?: string;
};

/**
 * A radio button drawn in pixels, in the text color. Only the picture: put it next to a hidden
 * `<input type="radio">`, which does the work and talks to screen readers.
 */
export function PixelRadio({ isChosen, className }: Props) {
  const pixels = isChosen ? CHOSEN_RADIO_PIXELS : EMPTY_RADIO_PIXELS;
  return <PixelArt pixels={pixels} colors={RADIO_COLORS} scale={RADIO_SCALE} className={className} />;
}

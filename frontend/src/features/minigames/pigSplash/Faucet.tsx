import { PixelArt } from "../../../components/PixelArt";
import { DRIP_COLUMN, FAUCET_COLUMN, FAUCET_ROW } from "./glassPicture";

// A faucet coming out of the wall on the right, its spout pointing down. The spout is as wide as
// a drip (DRIP_WIDTH), right above where the drips fall (DRIP_COLUMN).
const FAUCET_PIXELS = [
  "...ooooo...",
  "...ohhho...",
  "...ooooo...",
  ".....o...oo",
  "..oooooooow",
  ".offfffffow",
  "offwwffffow",
  "offfoooooow",
  "offfo...oow",
  "offfo....oo",
  "ooooo......",
];
const FAUCET_COLORS = {
  o: "fill-coin-ink",
  f: "fill-fog",
  w: "fill-coin-white",
  h: "fill-rose",
};

// DRIP_WIDTH by DRIP_HEIGHT pixels.
const DRIP_PIXELS = ["..o..", ".oso.", ".oso.", "ossso", "owsso", ".ooo."];
const DRIP_COLORS = {
  o: "fill-coin-ink",
  s: "fill-sky",
  w: "fill-coin-white",
};

/** The faucet above a glass. Its drips are what fill the glass. */
export function Faucet() {
  return (
    <g transform={`translate(${FAUCET_COLUMN} ${FAUCET_ROW})`}>
      <PixelArt pixels={FAUCET_PIXELS} colors={FAUCET_COLORS} scale={1} />
    </g>
  );
}

type FaucetDripProps = {
  /** The drip's top row. */
  row: number;
};

/** One drip of water on its way from the faucet to the glass. */
export function FaucetDrip({ row }: FaucetDripProps) {
  return (
    <g transform={`translate(${DRIP_COLUMN} ${row})`}>
      <PixelArt pixels={DRIP_PIXELS} colors={DRIP_COLORS} scale={1} />
    </g>
  );
}

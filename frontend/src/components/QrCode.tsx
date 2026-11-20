import { encode } from "uqr";

import { PixelArt } from "./PixelArt";

// Cameras need a quiet border of 4 empty squares around a QR code to find it.
const QUIET_BORDER_SQUARES = 4;

// Dark squares on a light background in both themes: cameras read codes best that way. The
// dark theme swaps Ink and Page (Ink is light there), so the classes swap back.
const QR_CODE_COLORS = {
  "#": "fill-ink dark:fill-page",
  o: "fill-page dark:fill-ink",
};

type Props = {
  /** What the code says when scanned, e.g. an authenticator app setup link. */
  text: string;
  /** Screen pixels per QR square. */
  scale: number;
};

/**
 * A QR code for a phone to scan, drawn with crisp square pixels. Screen readers skip it, so
 * always show the same information as text next to it.
 */
export function QrCode({ text, scale }: Props) {
  const qrCode = encode(text, { border: QUIET_BORDER_SQUARES });
  const rows = qrCode.data.map((row) => row.map((isDarkSquare) => (isDarkSquare ? "#" : "o")).join(""));

  return <PixelArt pixels={rows} colors={QR_CODE_COLORS} scale={scale} />;
}

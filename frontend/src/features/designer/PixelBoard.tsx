import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

import { drawableColor, type PixelColor, type PixelDesign } from "../../components/pixelDesign";
import { pixelAfterArrowKey } from "./drawing";

type Props = {
  design: PixelDesign;
  /** Names the board for screen readers, e.g. "Coin pixels". */
  label: string;
  /** The palette names by upper case "#RRGGBB", to say which color a pixel has. */
  colorNamesByHex: Map<string, string>;
  /** Draw on this pixel and start a stroke: the pixels until `onStrokeEnd` belong together. */
  onStrokeStart: (pixelIndex: number) => void;
  /** The stroke goes on over this pixel. */
  onStrokeMove: (pixelIndex: number) => void;
  onStrokeEnd: () => void;
};

/**
 * The grid to draw on, of any size. Mouse or finger: press and drag. Keyboard: the arrow keys
 * move between pixels and Enter draws, so Tab doesn't have to visit every pixel.
 */
export function PixelBoard({
  design,
  label,
  colorNamesByHex,
  onStrokeStart,
  onStrokeMove,
  onStrokeEnd,
}: Props) {
  const hintId = useId();
  const boardRef = useRef<HTMLDivElement>(null);
  const isDrawingRef = useRef(false);
  const [keyboardPixel, setKeyboardPixel] = useState(0);
  // A smaller board may not have the pixel the keyboard was on.
  const tabStop = Math.min(keyboardPixel, design.pixels.length - 1);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    const isMainButton = event.button === 0;
    const pixelIndex = pixelIndexOf(event.target);
    if (!isMainButton || pixelIndex === null) {
      return;
    }
    event.preventDefault();
    isDrawingRef.current = true;
    onStrokeStart(pixelIndex);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!isDrawingRef.current) {
      return;
    }
    // A finger drag keeps sending events to the pixel it started on, so ask the page which
    // pixel is under the pointer now.
    const pixelIndex = pixelIndexOf(document.elementFromPoint(event.clientX, event.clientY));
    if (pixelIndex !== null) {
      onStrokeMove(pixelIndex);
    }
  }

  function stopDrawing() {
    isDrawingRef.current = false;
    onStrokeEnd();
  }

  /** Enter or Space on a pixel (keyboard players). A mouse click already drew on pointer down. */
  function handleClick(pixelIndex: number, clickCount: number) {
    const isKeyboardClick = clickCount === 0;
    if (!isKeyboardClick) {
      return;
    }
    onStrokeStart(pixelIndex);
    onStrokeEnd();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const pixelIndex = pixelIndexOf(event.target);
    if (pixelIndex === null) {
      return;
    }
    const nextPixel = pixelAfterArrowKey(event.key, pixelIndex, design.size);
    if (nextPixel === null) {
      return;
    }
    event.preventDefault();
    setKeyboardPixel(nextPixel);
    boardRef.current?.querySelector<HTMLElement>(`[data-pixel-index="${nextPixel}"]`)?.focus();
  }

  return (
    <div className="space-y-3">
      {/* Touch drawing would scroll the page without touch-none. */}
      <div
        ref={boardRef}
        role="group"
        aria-label={label}
        aria-describedby={hintId}
        className="grid w-full max-w-80 touch-none gap-px overflow-hidden rounded-lg border border-line-strong bg-line-strong select-none"
        style={{ gridTemplateColumns: `repeat(${design.size}, minmax(0, 1fr))` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={stopDrawing}
        onPointerCancel={stopDrawing}
        onPointerLeave={stopDrawing}
        onKeyDown={handleKeyDown}
      >
        {design.pixels.map((color, pixelIndex) => (
          <button
            // A pixel is its position on the board.
            key={pixelIndex}
            type="button"
            data-pixel-index={pixelIndex}
            tabIndex={pixelIndex === tabStop ? 0 : -1}
            aria-label={describePixel(pixelIndex, design.size, color, colorNamesByHex)}
            onClick={(event) => handleClick(pixelIndex, event.detail)}
            onFocus={() => setKeyboardPixel(pixelIndex)}
            // See-through pixels show the page. The focused one sits above its neighbors, so
            // they don't cover its outline.
            className="relative aspect-square [--button-cap-radius:4px] button-fill-page focus-visible:z-10"
            style={{ "--button-fill": drawableColor(color) ?? undefined } as CSSProperties}
          />
        ))}
      </div>
      <p id={hintId} className="max-w-80 text-sm text-ink-soft">
        Press and drag to draw. On a keyboard, use the arrow keys and Enter.
      </p>
    </div>
  );
}

/** The pixel an element is, or null for anything else (the gaps, or outside the board). */
function pixelIndexOf(element: EventTarget | null): number | null {
  if (!(element instanceof HTMLElement) || element.dataset.pixelIndex === undefined) {
    return null;
  }
  return Number(element.dataset.pixelIndex);
}

function describePixel(
  pixelIndex: number,
  size: number,
  color: PixelColor,
  colorNamesByHex: Map<string, string>,
): string {
  const row = Math.floor(pixelIndex / size) + 1;
  const column = (pixelIndex % size) + 1;
  let colorName = "see-through";
  if (color !== null) {
    colorName = colorNamesByHex.get(color.toUpperCase()) ?? "a color";
  }
  return `Row ${row}, column ${column}: ${colorName}`;
}

import { useRef, useState, type PointerEvent, type ReactNode } from "react";

import { describeApiError } from "../../api/client";
import type { CoinPalette, CoinTemplate } from "../../api/coins";
import { Button } from "../../components/Button";
import { COIN_PALETTE_BACKGROUNDS, type CoinPixels } from "../../components/coinArt";
import { CoinIcon } from "../../components/CoinIcon";
import { joinClassNames } from "../../components/joinClassNames";
import { Notice } from "../../components/Notice";
import { SegmentedControl, type SegmentOption } from "../../components/SegmentedControl";
import { useCoinPalette, useCoinTemplates } from "./coinQueries";
import { emptyPixels, fillArea, isBlank, paintPixel, type PixelColor } from "./coinDrawing";

type Tool = "draw" | "erase" | "fill";

const TOOL_OPTIONS: SegmentOption<Tool>[] = [
  { value: "draw", label: "Draw" },
  { value: "erase", label: "Erase" },
  { value: "fill", label: "Fill" },
];

// Undo remembers this many steps back.
const MOST_UNDO_STEPS = 50;

type Props = {
  /** The design to start from (the room's current coin), or null to start blank. */
  initialCoin: CoinPixels | null;
  saveLabel: string;
  isSaving: boolean;
  saveError: Error | null;
  onSave: (coin: CoinPixels) => void;
  /** Another button next to Save, like "Skip, use the default coin". */
  otherAction?: ReactNode;
};

/**
 * The coin designer (FRONTEND.md section 10): a 6x6 grid with the palette and a see-through
 * eraser, draw, erase, fill, clear and undo, starter templates, and a live preview at small and
 * large size. The server checks the design again when it's saved.
 */
export function CoinDesigner(props: Props) {
  const palette = useCoinPalette();
  const templates = useCoinTemplates();

  if (palette.error) {
    return <Notice tone="error">{describeApiError(palette.error)}</Notice>;
  }
  if (!palette.data) {
    return null;
  }
  return <DesignerBoard palette={palette.data} templates={templates.data ?? []} {...props} />;
}

type BoardProps = Props & {
  palette: CoinPalette;
  templates: CoinTemplate[];
};

function DesignerBoard({
  palette,
  templates,
  initialCoin,
  saveLabel,
  isSaving,
  saveError,
  onSave,
  otherAction,
}: BoardProps) {
  const size = palette.size;
  const [pixels, setPixels] = useState<PixelColor[]>(() => startingPixels(initialCoin, size));
  const [undoSteps, setUndoSteps] = useState<PixelColor[][]>([]);
  const [tool, setTool] = useState<Tool>("draw");
  const [chosenColor, setChosenColor] = useState(palette.colors[0]?.hex ?? null);
  const isDrawingRef = useRef(false);

  /** Keep the design as it is now, so Undo can bring it back. */
  function rememberForUndo() {
    setUndoSteps((steps) => [...steps, pixels].slice(-MOST_UNDO_STEPS));
  }

  function changeDesign(newPixels: PixelColor[]) {
    rememberForUndo();
    setPixels(newPixels);
  }

  function undo() {
    const lastStep = undoSteps[undoSteps.length - 1];
    if (lastStep === undefined) {
      return;
    }
    setPixels(lastStep);
    setUndoSteps(undoSteps.slice(0, -1));
  }

  function chooseColor(hex: string) {
    setChosenColor(hex);
    // Picking a color means drawing with it, unless the fill bucket is out.
    if (tool === "erase") {
      setTool("draw");
    }
  }

  /** What the current tool does to one pixel. */
  function applyTool(pixelIndex: number) {
    if (tool === "fill") {
      setPixels((current) => fillArea(current, size, pixelIndex, chosenColor));
      return;
    }
    let color = chosenColor;
    if (tool === "erase") {
      color = null;
    }
    setPixels((current) => paintPixel(current, pixelIndex, color));
  }

  // Drawing with a mouse or finger: press to start a stroke, drag to keep drawing. One stroke
  // is one undo step.
  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    const pixelIndex = pixelIndexOf(event.target);
    if (pixelIndex === null) {
      return;
    }
    event.preventDefault();
    rememberForUndo();
    isDrawingRef.current = true;
    applyTool(pixelIndex);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    // The fill bucket only fills once per press.
    if (!isDrawingRef.current || tool === "fill") {
      return;
    }
    // A finger drag keeps sending events to the pixel it started on, so ask the page which
    // pixel is under the pointer now.
    const pixelIndex = pixelIndexOf(document.elementFromPoint(event.clientX, event.clientY));
    if (pixelIndex !== null) {
      applyTool(pixelIndex);
    }
  }

  function stopDrawing() {
    isDrawingRef.current = false;
  }

  /** Enter or Space on a pixel (keyboard players). A mouse click already drew on pointer down. */
  function handleKeyboardClick(pixelIndex: number, clickCount: number) {
    const isKeyboardClick = clickCount === 0;
    if (!isKeyboardClick) {
      return;
    }
    rememberForUndo();
    applyTool(pixelIndex);
  }

  const coin: CoinPixels = { size, pixels };
  const colorNamesByHex = new Map(palette.colors.map((color) => [color.hex.toUpperCase(), color.name]));
  const isDesignBlank = isBlank(pixels);
  // A blank design previews as the default coin: that's what the room uses without one.
  let previewCoin: CoinPixels | null = coin;
  if (isDesignBlank) {
    previewCoin = null;
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
        <div className="space-y-4">
          {/* Touch drawing would scroll the page without touch-none. */}
          <div
            role="group"
            aria-label="Coin pixels"
            className="grid w-full max-w-72 touch-none gap-px overflow-hidden rounded-lg border border-line-strong bg-line-strong select-none"
            style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={stopDrawing}
            onPointerCancel={stopDrawing}
            onPointerLeave={stopDrawing}
          >
            {pixels.map((color, pixelIndex) => (
              <button
                // The grid never changes size, so the position is a stable key.
                key={pixelIndex}
                type="button"
                data-pixel-index={pixelIndex}
                aria-label={describePixel(pixelIndex, size, color, colorNamesByHex)}
                onClick={(event) => handleKeyboardClick(pixelIndex, event.detail)}
                className={joinClassNames("aspect-square", backgroundFor(color))}
              />
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" disabled={undoSteps.length === 0} onClick={undo}>
              Undo
            </Button>
            <Button
              variant="secondary"
              disabled={isDesignBlank}
              onClick={() => changeDesign(emptyPixels(size))}
            >
              Clear
            </Button>
          </div>
        </div>

        <div className="space-y-6">
          <SegmentedControl label="Tool" options={TOOL_OPTIONS} value={tool} onChange={setTool} />

          <div className="space-y-2">
            <p className="mono-label text-ink-faint">Colors</p>
            <div role="group" aria-label="Colors" className="flex max-w-80 flex-wrap gap-2">
              {palette.colors.map((paletteColor) => {
                const isChosen = paletteColor.hex === chosenColor && tool !== "erase";
                let chosenClasses = "";
                if (isChosen) {
                  chosenClasses = "ring-2 ring-ink ring-offset-2 ring-offset-page";
                }
                return (
                  <button
                    key={paletteColor.hex}
                    type="button"
                    aria-label={paletteColor.name}
                    title={paletteColor.name}
                    aria-pressed={isChosen}
                    onClick={() => chooseColor(paletteColor.hex)}
                    className={joinClassNames(
                      "size-11 rounded-lg border border-line-strong",
                      backgroundFor(paletteColor.hex),
                      chosenClasses,
                    )}
                  />
                );
              })}
            </div>
          </div>

          {templates.length > 0 && (
            <div className="space-y-2">
              <p className="mono-label text-ink-faint">Start from a template</p>
              <div className="flex flex-wrap gap-2">
                {templates.map((template) => (
                  <Button
                    key={template.id}
                    variant="secondary"
                    onClick={() => changeDesign([...template.pixels])}
                  >
                    <CoinIcon coin={template} size="small" />
                    {template.name}
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <p className="mono-label text-ink-faint">Preview</p>
            <div className="flex items-end gap-6 rounded-xl bg-surface p-4">
              <CoinIcon coin={previewCoin} size="large" />
              <CoinIcon coin={previewCoin} size="medium" />
              <CoinIcon coin={previewCoin} size="small" />
            </div>
          </div>
        </div>
      </div>

      {isDesignBlank && <p className="text-sm text-ink-soft">Color at least one pixel to save your coin.</p>}
      {saveError && <Notice tone="error">{describeApiError(saveError)}</Notice>}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button disabled={isDesignBlank || isSaving} onClick={() => onSave(coin)}>
          {isSaving ? "Saving..." : saveLabel}
        </Button>
        {otherAction}
      </div>
    </div>
  );
}

function startingPixels(initialCoin: CoinPixels | null, size: number): PixelColor[] {
  if (initialCoin === null || initialCoin.size !== size) {
    return emptyPixels(size);
  }
  return [...initialCoin.pixels];
}

/** The pixel an element is, or null for anything else (the gaps, or outside the grid). */
function pixelIndexOf(element: EventTarget | null): number | null {
  if (!(element instanceof HTMLElement) || element.dataset.pixelIndex === undefined) {
    return null;
  }
  return Number(element.dataset.pixelIndex);
}

/** See-through pixels show the page. Unknown colors (never from our palette) too. */
function backgroundFor(color: PixelColor): string {
  if (color === null) {
    return "bg-page";
  }
  return COIN_PALETTE_BACKGROUNDS[color.toUpperCase()] ?? "bg-page";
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

import { useRef, useState, type ReactNode } from "react";

import { describeApiError } from "../../api/client";
import type { DesignTemplate, DrawingKit } from "../../api/designs";
import { Button } from "../../components/Button";
import type { DesignKind } from "../../components/defaultDesigns";
import { DesignIcon } from "../../components/DesignIcon";
import { Notice } from "../../components/Notice";
import type { PixelColor, PixelDesign } from "../../components/pixelDesign";
import { SegmentedControl, type SegmentOption } from "../../components/SegmentedControl";
import { DESIGN_TEXTS } from "./designTexts";
import {
  drawStroke,
  emptyDesign,
  fillArea,
  fitDesign,
  isBlank,
  paintPixel,
  undoStroke,
  type Drawing,
} from "./drawing";
import { PaletteColors } from "./PaletteColors";
import { PixelBoard } from "./PixelBoard";
import { SizePicker } from "./SizePicker";
import { useDrawingKit } from "./useDrawingKit";

type Tool = "draw" | "erase" | "fill";

const TOOL_OPTIONS: SegmentOption<Tool>[] = [
  { value: "draw", label: "Draw" },
  { value: "erase", label: "Erase" },
  { value: "fill", label: "Fill" },
];

type Props = {
  kind: DesignKind;
  /** The design to start from (the newest one), or null to start blank. */
  initialDesign: PixelDesign | null;
  isSaving: boolean;
  saveError: Error | null;
  onSave: (design: PixelDesign) => void;
  /** Another button next to Save, like "Skip, use the default coin". */
  otherAction?: ReactNode;
};

/**
 * The pixel designer for coins and frames (FRONTEND.md section 10): a grid with the player's
 * palettes and a see-through eraser, draw, erase, fill, clear and undo, starter templates, and a
 * live preview. It offers what the player's drawing kit has, so bigger frames and more palettes
 * just show up here. The server checks the design again when it's saved.
 */
export function PixelDesigner(props: Props) {
  const kit = useDrawingKit();

  if (kit.error) {
    return <Notice tone="error">{describeApiError(kit.error)}</Notice>;
  }
  if (!kit.data) {
    return null;
  }
  return <DesignerBoard kit={kit.data} {...props} />;
}

type BoardProps = Props & {
  kit: DrawingKit;
};

function DesignerBoard({ kit, kind, initialDesign, isSaving, saveError, onSave, otherAction }: BoardProps) {
  const texts = DESIGN_TEXTS[kind];
  const [drawing, setDrawing] = useState<Drawing>(() => ({
    design: startingDesign(initialDesign, kit.sizes),
    undoSteps: [],
  }));
  const { design, undoSteps } = drawing;
  const [tool, setTool] = useState<Tool>("draw");
  const [chosenColor, setChosenColor] = useState<PixelColor>(() => firstColor(kit));
  // The design before the stroke being drawn, or null between strokes.
  const designBeforeStrokeRef = useRef<PixelDesign | null>(null);

  /** Change the whole design at once (another size, a template, or Clear). */
  function changeDesign(newDesign: PixelDesign) {
    setDrawing((current) => drawStroke(current, design, newDesign));
  }

  function chooseColor(hex: string) {
    setChosenColor(hex);
    // Picking a color means drawing with it, unless the fill bucket is out.
    if (tool === "erase") {
      setTool("draw");
    }
  }

  /** What the current tool makes of a design at one pixel. */
  function applyTool(designToChange: PixelDesign, pixelIndex: number): PixelDesign {
    if (tool === "fill") {
      return fillArea(designToChange, pixelIndex, chosenColor);
    }
    let color = chosenColor;
    if (tool === "erase") {
      color = null;
    }
    return paintPixel(designToChange, pixelIndex, color);
  }

  function drawPixel(pixelIndex: number, designBeforeStroke: PixelDesign) {
    setDrawing((current) => drawStroke(current, designBeforeStroke, applyTool(current.design, pixelIndex)));
  }

  // One stroke is one undo step.
  function startStroke(pixelIndex: number) {
    designBeforeStrokeRef.current = design;
    drawPixel(pixelIndex, design);
  }

  function continueStroke(pixelIndex: number) {
    const designBeforeStroke = designBeforeStrokeRef.current;
    // The fill bucket only fills once per press.
    if (designBeforeStroke === null || tool === "fill") {
      return;
    }
    drawPixel(pixelIndex, designBeforeStroke);
  }

  function endStroke() {
    designBeforeStrokeRef.current = null;
  }

  const isDesignBlank = isBlank(design);
  // A blank design previews as the default one: that's what everyone sees without a drawing.
  let previewDesign: PixelDesign | null = design;
  if (isDesignBlank) {
    previewDesign = null;
  }

  return (
    <div className="space-y-8">
      {/* Everyone has the free size, so it's only a choice with a second one. */}
      {kit.sizes.length > 1 && (
        <SizePicker
          sizes={kit.sizes}
          size={design.size}
          onChange={(size) => changeDesign(fitDesign(design, size))}
        />
      )}

      <div className="grid gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
        <div className="space-y-4">
          <PixelBoard
            design={design}
            label={texts.boardLabel}
            colorNamesByHex={colorNamesByHex(kit)}
            onStrokeStart={startStroke}
            onStrokeMove={continueStroke}
            onStrokeEnd={endStroke}
          />
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              disabled={undoSteps.length === 0}
              onClick={() => setDrawing(undoStroke)}
            >
              Undo
            </Button>
            <Button
              variant="secondary"
              disabled={isDesignBlank}
              onClick={() => changeDesign(emptyDesign(design.size))}
            >
              Clear
            </Button>
          </div>
        </div>

        <div className="space-y-6">
          <SegmentedControl label="Tool" options={TOOL_OPTIONS} value={tool} onChange={setTool} />
          <PaletteColors
            palettes={kit.palettes}
            chosenColor={tool === "erase" ? null : chosenColor}
            onChoose={chooseColor}
          />
          <TemplateButtons
            kind={kind}
            // A bigger template wouldn't fit on this board.
            templates={kit.templates.filter((template) => template.size <= design.size)}
            onChoose={(template) => changeDesign(fitDesign(template, design.size))}
          />
          <div className="space-y-2">
            <p className="mono-label text-ink-faint">Preview</p>
            <div className="flex items-end gap-6 rounded-xl bg-surface p-4">
              <DesignIcon kind={kind} design={previewDesign} size="large" />
              <DesignIcon kind={kind} design={previewDesign} size="medium" />
              <DesignIcon kind={kind} design={previewDesign} size="small" />
            </div>
          </div>
        </div>
      </div>

      {isDesignBlank && <p className="text-sm text-ink-soft">{texts.blankHint}</p>}
      {saveError && <Notice tone="error">{describeApiError(saveError)}</Notice>}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button variant="success" disabled={isDesignBlank || isSaving} onClick={() => onSave(design)}>
          {isSaving ? "Saving..." : texts.saveLabel}
        </Button>
        {otherAction}
      </div>
    </div>
  );
}

type TemplateButtonsProps = {
  kind: DesignKind;
  templates: DesignTemplate[];
  onChoose: (template: DesignTemplate) => void;
};

function TemplateButtons({ kind, templates, onChoose }: TemplateButtonsProps) {
  if (templates.length === 0) {
    return null;
  }
  return (
    <div className="space-y-2">
      <p className="mono-label text-ink-faint">Start from a template</p>
      <div className="flex flex-wrap gap-2">
        {templates.map((template) => (
          <Button key={template.id} variant="secondary" onClick={() => onChoose(template)}>
            <DesignIcon kind={kind} design={template} size="small" />
            {template.name}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** The design to edit, on the player's smallest board it fits on. Without one, an empty small board. */
function startingDesign(initialDesign: PixelDesign | null, sizes: number[]): PixelDesign {
  const smallestSize = Math.min(...sizes);
  if (initialDesign === null) {
    return emptyDesign(smallestSize);
  }
  const sizesItFitsOn = sizes.filter((size) => size >= initialDesign.size);
  if (sizesItFitsOn.length === 0) {
    return fitDesign(initialDesign, Math.max(...sizes));
  }
  return fitDesign(initialDesign, Math.min(...sizesItFitsOn));
}

function firstColor(kit: DrawingKit): PixelColor {
  return kit.palettes[0]?.colors[0]?.hex ?? null;
}

function colorNamesByHex(kit: DrawingKit): Map<string, string> {
  const colors = kit.palettes.flatMap((palette) => palette.colors);
  return new Map(colors.map((color) => [color.hex.toUpperCase(), color.name]));
}

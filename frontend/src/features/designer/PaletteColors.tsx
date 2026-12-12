import type { CSSProperties } from "react";

import type { Palette } from "../../api/designs";
import { joinClassNames } from "../../components/joinClassNames";
import { drawableColor, type PixelColor } from "../../components/pixelDesign";

type Props = {
  palettes: Palette[];
  /** The color being drawn with, or null while erasing. */
  chosenColor: PixelColor;
  onChoose: (hex: string) => void;
};

/** The colors of every palette the player has. With more than one palette, each shows its name. */
export function PaletteColors({ palettes, chosenColor, onChoose }: Props) {
  const hasManyPalettes = palettes.length > 1;

  return (
    <div className="space-y-4">
      {palettes.map((palette) => {
        const label = hasManyPalettes ? `${palette.name} colors` : "Colors";
        return (
          <div key={palette.id} className="space-y-2">
            <p className="mono-label text-ink-faint">{label}</p>
            <div role="group" aria-label={label} className="flex max-w-80 flex-wrap gap-2">
              {palette.colors.map((paletteColor) => (
                <ColorButton
                  key={paletteColor.hex}
                  name={paletteColor.name}
                  hex={paletteColor.hex}
                  isChosen={paletteColor.hex === chosenColor}
                  onChoose={onChoose}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

type ColorButtonProps = {
  name: string;
  hex: string;
  isChosen: boolean;
  onChoose: (hex: string) => void;
};

function ColorButton({ name, hex, isChosen, onChoose }: ColorButtonProps) {
  let chosenClasses = "";
  if (isChosen) {
    chosenClasses = "ring-2 ring-ink ring-offset-2 ring-offset-page";
  }
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      aria-pressed={isChosen}
      onClick={() => onChoose(hex)}
      className={joinClassNames("size-11 rounded-md button-edge-line-strong button-fill-page", chosenClasses)}
      style={{ "--button-fill": drawableColor(hex) ?? undefined } as CSSProperties}
    />
  );
}

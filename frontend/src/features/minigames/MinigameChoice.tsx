import type { MinigameInfo } from "../../api/minigames";
import { Button } from "../../components/Button";
import { PixelArt } from "../../components/PixelArt";
import type { MinigameThumbnail } from "./minigameViews";

const PIXEL_SCALE = 4;
const ARROW_PIXELS = ["#..", "##.", "###", "##.", "#.."];
const ARROW_COLORS = { "#": "fill-current" };
const ARROW_BUTTON_CLASSES = "size-11 shrink-0 px-0!";

type Props = {
  minigame: MinigameInfo;
  thumbnail: MinigameThumbnail;
  positionLabel?: string;
  isStarting: boolean;
  onNavigate: (direction: -1 | 1) => void;
};

/** Show the selected game's art and description between two pixel arrow buttons. */
export function MinigameChoice({ minigame, thumbnail, positionLabel, isStarting, onNavigate }: Props) {
  return (
    <div className="flex items-center gap-2 sm:gap-4">
      {positionLabel && (
        <Button
          variant="secondary"
          aria-label="Previous minigame"
          className={ARROW_BUTTON_CLASSES}
          disabled={isStarting}
          onClick={() => onNavigate(-1)}
        >
          <PixelArt pixels={ARROW_PIXELS} colors={ARROW_COLORS} scale={PIXEL_SCALE} className="rotate-180" />
        </Button>
      )}
      <div
        role="status"
        className="pixel-panel flex min-w-0 flex-1 flex-col items-center gap-3 bg-card p-3 text-center text-ink [--pixel-panel-edge:var(--color-card-border)] sm:flex-row sm:gap-5 sm:p-4 sm:text-left"
      >
        <PixelArt
          pixels={thumbnail.pixels}
          colors={thumbnail.colors}
          scale={PIXEL_SCALE}
          className="pixel-frame max-w-full shrink-0"
        />
        <div className="min-w-0 space-y-1">
          {positionLabel && <span className="sr-only">{positionLabel}</span>}
          <p className="font-pixel text-xl break-words">{minigame.name}</p>
          <p className="text-sm break-words">{minigame.description}</p>
        </div>
      </div>
      {positionLabel && (
        <Button
          variant="secondary"
          aria-label="Next minigame"
          className={ARROW_BUTTON_CLASSES}
          disabled={isStarting}
          onClick={() => onNavigate(1)}
        >
          <PixelArt pixels={ARROW_PIXELS} colors={ARROW_COLORS} scale={PIXEL_SCALE} />
        </Button>
      )}
    </div>
  );
}

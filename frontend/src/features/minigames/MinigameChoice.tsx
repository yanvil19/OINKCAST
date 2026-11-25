import type { MinigameInfo } from "../../api/minigames";
import { PixelArt } from "../../components/PixelArt";
import { findMinigameView } from "./minigameViews";

// 4 screen pixels per art pixel, the same as the pixel frames around it (STYLES.md section 5).
const PIXEL_SCALE = 4;

// An arrow that points at the chosen game, like in an old video game's menu.
const POINTER_PIXELS = ["#..", "##.", "###", "##.", "#.."];
const POINTER_COLORS = { "#": "fill-current" };

// The radio button is hidden, so the box shows the keyboard focus, outside its pixel frame.
const BOX_CLASSES =
  "pixel-panel flex cursor-pointer items-center gap-3 bg-page p-2 has-checked:bg-ink has-checked:text-page has-focus-visible:outline-2 has-focus-visible:outline-offset-16 has-focus-visible:outline-ink";

type Props = {
  /** The radio group's name, the same for every minigame on the form. */
  groupName: string;
  minigame: MinigameInfo;
  isChosen: boolean;
  onChoose: () => void;
};

/**
 * One minigame to choose on the start form (FRONTEND.md section 9), drawn like a menu in an old
 * video game: its square pixel picture, then its name, in a pixel frame. The whole box is the
 * choice. When chosen, it turns Ink and an arrow points at the name.
 */
export function MinigameChoice({ groupName, minigame, isChosen, onChoose }: Props) {
  const view = findMinigameView(minigame.key);
  if (view === null) {
    return null;
  }

  return (
    <label className={BOX_CLASSES}>
      <input
        type="radio"
        name={groupName}
        value={minigame.key}
        checked={isChosen}
        onChange={onChoose}
        className="sr-only"
      />
      <PixelArt
        pixels={view.thumbnail.pixels}
        colors={view.thumbnail.colors}
        scale={PIXEL_SCALE}
        className="pixel-frame shrink-0"
      />
      {/* Takes its space even when hidden, so the name doesn't move when the game is chosen. */}
      <PixelArt
        pixels={POINTER_PIXELS}
        colors={POINTER_COLORS}
        scale={PIXEL_SCALE}
        className={isChosen ? "shrink-0 motion-safe:animate-pointer-nudge" : "invisible shrink-0"}
      />
      <span className="min-w-0 font-pixel text-xl break-words">{minigame.name}</span>
    </label>
  );
}

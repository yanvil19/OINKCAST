import type { MinigameView } from "../minigameViews";
import { PigSplashGlasses } from "./PigSplashGlasses";
import { PigSplashLineup } from "./PigSplashLineup";
import { PIG_SPLASH_THUMBNAIL } from "./pigSplashThumbnail";

/** The pig splash in the app (MINIGAMES.md section 4). */
export const PIG_SPLASH_VIEW: MinigameView = {
  thumbnail: PIG_SPLASH_THUMBNAIL,
  entrantCountLegend: "How many pigs",
  startLabel: "Start the splash",
  watchLabel: "Watch the splash",
  replayTitle: "The splash",
  playingMessage: "Picks are closed. The pigs drop in a moment.",
  Lineup: PigSplashLineup,
  Replay: PigSplashGlasses,
};

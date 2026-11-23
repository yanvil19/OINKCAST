import type { MinigameView } from "../minigameViews";
import { PigRaceLineup } from "./PigRaceLineup";
import { PigRaceTrack } from "./PigRaceTrack";

/** The pig race in the app (MINIGAMES.md section 3). */
export const PIG_RACE_VIEW: MinigameView = {
  entrantCountLegend: "How many pigs",
  startLabel: "Start the race",
  watchLabel: "Watch the race",
  replayTitle: "The race",
  playingMessage: "Picks are closed. The race starts in a moment.",
  Lineup: PigRaceLineup,
  Replay: PigRaceTrack,
};

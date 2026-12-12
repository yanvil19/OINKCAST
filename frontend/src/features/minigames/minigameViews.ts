/**
 * How the app shows each minigame (MINIGAMES.md section 2, "Adding a minigame"). The server
 * runs the games; each one here only says its words and how to draw its entrants and replay.
 * A game the server has but this list doesn't is left out of "Start a minigame", and its
 * rounds show as plain predictions.
 */
import type { ComponentType } from "react";

import type { MinigameRound } from "../../api/minigames";
import type { Prediction } from "../../api/predictions";
import { PIG_FART_KEY } from "../../api/minigames";
import { PigFartRecap } from "./pigFart/PigFartResults";
import { PIG_FART_THUMBNAIL } from "./pigFart/sittingPig";
import { PIG_RACE_VIEW } from "./pigRace/pigRaceView";
import { PIG_SPLASH_VIEW } from "./pigSplash/pigSplashView";

export type MinigameLineupProps = {
  prediction: Prediction;
  round: MinigameRound;
};

export type MinigameReplayProps = {
  /** The finished prediction (the answers' names, the result). */
  prediction: Prediction;
  round: MinigameRound;
  /** What the server saved when it played the round. Each game reads its own. */
  outcome: unknown;
  /** Called once when the replay reaches its end (right away with reduced motion). */
  onFinished: () => void;
};

/** A minigame's square picture, 24 by 24 pixels, in `PixelArt` rows and colors. */
export type MinigameThumbnail = {
  pixels: readonly string[];
  colors: Record<string, string>;
};

export type MinigameView = {
  /** The game's picture next to its name on the start form. */
  thumbnail: MinigameThumbnail;
  /** Above the entrant count on the start form: "How many pigs". */
  entrantCountLegend: string;
  /** The start form's button: "Start the race". */
  startLabel: string;
  /** Opens the replay: "Watch the race". */
  watchLabel: string;
  /** The replay dialog's title: "The race". */
  replayTitle: string;
  /** On the card after picks close, before the round is played. */
  playingMessage: string;
  /** The entrants on the prediction card, above the answers. */
  Lineup: ComponentType<MinigameLineupProps>;
  /** Plays back what happened. */
  Replay: ComponentType<MinigameReplayProps>;
};

/** Every minigame the app can show, by the server's key. One line per game. */
export const MINIGAME_VIEWS: Record<string, MinigameView> = {
  pig_race: PIG_RACE_VIEW,
  pig_splash: PIG_SPLASH_VIEW,
  [PIG_FART_KEY]: {
    thumbnail: PIG_FART_THUMBNAIL,
    entrantCountLegend: "Player limit",
    startLabel: "Open Pig Fart lobby",
    watchLabel: "See the results",
    replayTitle: "Pig Fart results",
    playingMessage: "Voting is closed. Pig Fart is live.",
    Lineup: () => null,
    Replay: PigFartRecap,
  },
};

/** How to show the minigame with this key, or null if this app doesn't know it. */
export function findMinigameView(game: string): MinigameView | null {
  return MINIGAME_VIEWS[game] ?? null;
}

/**
 * Minigames (BACKEND.md section 4, "Minigames"; MINIGAMES.md). A minigame round is a prediction
 * of kind "minigame": its entrants are the answers, and playing it gives the result. Field names
 * match the server's JSON.
 */
import { apiRequest } from "./client";
import type { Prediction } from "./predictions";

/** A minigame a mod can start in a room. */
export type MinigameInfo = {
  /** e.g. "pig_race". Saved with every round. */
  key: string;
  name: string;
  description: string;
  min_entrants: number;
  max_entrants: number;
  default_entrants: number;
};

/** One entrant of a round, next to the answer players pick for it. */
export type MinigameEntrant = {
  answer_id: number;
  /**
   * What players may see about it, by the minigame's own rules (a pig's traits). Before the
   * round is played, the server leaves out anything that would give the result away.
   */
  traits: Record<string, string>;
};

/** A minigame round, as part of its prediction. */
export type MinigameRound = {
  id: number;
  game: string;
  /** In answer order. */
  entrants: MinigameEntrant[];
  is_played: boolean;
  played_at: string | null;
};

/** What happened when a round was played. Each minigame reads its own `outcome`. */
export type MinigameReplay = {
  round_id: number;
  game: string;
  outcome: unknown;
  /** The finished prediction, for me: the result, my pick and every entrant's traits. */
  prediction: Prediction;
};

export type NewMinigameRound = {
  game: string;
  entrant_count: number;
  /** How long picks stay open. The same limits as a prediction's timer. */
  timer_seconds: number;
};

/** Every minigame a mod can start. */
export function fetchMinigames(): Promise<MinigameInfo[]> {
  return apiRequest<MinigameInfo[]>("/api/minigames");
}

/**
 * Start a minigame round in a room (owner or mod). It comes back as the new prediction. Throws
 * `invalid_minigame` or `invalid_prediction` with the reason.
 */
export function startMinigame(roomId: number, newRound: NewMinigameRound): Promise<Prediction> {
  return apiRequest<Prediction>(`/api/rooms/${roomId}/minigames`, { method: "POST", body: newRound });
}

/**
 * The replay of a minigame prediction's round, once it's played. Throws `minigame_not_played`
 * before that.
 */
export function fetchMinigameReplay(predictionId: number): Promise<MinigameReplay> {
  return apiRequest<MinigameReplay>(`/api/predictions/${predictionId}/replay`);
}

export const PIG_FART_KEY = "pig_fart";

export type PigFartResult = {
  players: Record<string, string>;
  places: number[];
  tap_count: number;
};

export type PigFartState = { server_time: string } & (
  | { status: "waiting" | "cancelled" }
  | ({ status: "finished" } & PigFartResult)
  | {
      status: "playing";
      players: Record<string, string>;
      safe_players: number[];
      current_player_id: number;
      dice_roll: number;
      taps_left: number;
      tap_count: number;
      next_automatic_tap_at: string;
      is_automatic: boolean;
    }
);

export function fetchPigFart(predictionId: number): Promise<PigFartState> {
  return apiRequest<PigFartState>(`/api/predictions/${predictionId}/pig-fart`);
}

export function tapPigFart(predictionId: number, tapCount: number): Promise<PigFartState> {
  return apiRequest<PigFartState>(`/api/predictions/${predictionId}/pig-fart/tap`, {
    method: "POST",
    body: { tap_count: tapCount },
  });
}

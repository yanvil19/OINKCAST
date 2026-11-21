/**
 * The AI prediction helper (BACKEND.md section 4, "AI"). Field names match the server's JSON.
 * Errors come back as an `ApiError`: `ai_disabled`, `ai_unavailable`, `ai_daily_limit_reached`
 * or `ai_idea_not_allowed`, each with a friendly message.
 */
import { apiRequest } from "./client";

/** Only a suggestion: the player checks and edits it before posting. */
export type PredictionSuggestion = {
  question: string;
  answers: string[];
  rules: string;
  /** AI helps left today, after this one. */
  uses_left: number;
};

/** Turn a rough idea into a question, answers and result rules (room owner or mod). */
export function suggestPrediction(roomId: number, idea: string): Promise<PredictionSuggestion> {
  return apiRequest<PredictionSuggestion>("/api/ai/prediction-helper", {
    method: "POST",
    body: { room_id: roomId, idea },
  });
}

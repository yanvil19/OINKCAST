import type { MinigameRound } from "../../api/minigames";
import type { Prediction } from "../../api/predictions";

/** Each entrant's name, in order: the text of the answer it stands for. */
export function entrantNames(prediction: Prediction, round: MinigameRound): string[] {
  return round.entrants.map((entrant) => {
    const answer = prediction.answers.find((candidate) => candidate.id === entrant.answer_id);
    return answer?.text ?? "";
  });
}

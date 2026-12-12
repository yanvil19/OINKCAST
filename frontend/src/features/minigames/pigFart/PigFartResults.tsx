import type { PigFartResult } from "../../../api/minigames";
import { Notice } from "../../../components/Notice";
import type { MinigameReplayProps } from "../minigameViews";
import { PigFartPig } from "./PigFartPig";

/** Results in finishing order, including the final player left in the game. */
export function PigFartResults({ players, places }: Pick<PigFartResult, "players" | "places">) {
  const winner = places[0];
  return (
    <div className="space-y-3">
      <div className="grid justify-items-center">
        <PigFartPig canTap={false} tapCount={0} fartCount={1} onTap={() => {}} showLastFart />
      </div>
      <Notice tone="success">
        {winner === undefined ? "Game finished" : `${players[winner]} won the coin pool!`}
      </Notice>
      <ol className="list-decimal space-y-1 pl-6 text-ink-soft">
        {places.map((player) => (
          <li key={player}>{players[player]}</li>
        ))}
      </ol>
    </div>
  );
}

export function PigFartRecap({ outcome }: MinigameReplayProps) {
  const result = outcome as Partial<PigFartResult> | null;
  if (!result?.players || !Array.isArray(result.places)) {
    return <Notice tone="info">This game's results aren't available.</Notice>;
  }
  return <PigFartResults players={result.players} places={result.places} />;
}

import type { PigFartResult } from "../../../api/minigames";
import { Notice } from "../../../components/Notice";
import type { MinigameReplayProps } from "../minigameViews";

/** Results in finishing order, including the final player left in the game. */
export function PigFartResults({ players, places }: Pick<PigFartResult, "players" | "places">) {
  const winner = places[0];
  let resultMessage = "Game finished";
  if (winner !== undefined) {
    resultMessage =
      places.length === 1
        ? `${players[winner]} made the pig fart and got their stake back!`
        : `${players[winner]} won the coin pool!`;
  }
  return (
    <div className="space-y-3">
      <Notice tone="success">{resultMessage}</Notice>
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

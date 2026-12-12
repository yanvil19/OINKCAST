import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense } from "react";

import { describeApiError } from "../../../api/client";
import { fetchPigFart, tapPigFart } from "../../../api/minigames";
import type { Prediction } from "../../../api/predictions";
import { Loader } from "../../../components/Loader";
import { Notice } from "../../../components/Notice";
import type { PixelDesign } from "../../../components/pixelDesign";
import { useMe } from "../../../hooks/useMe";
import { PickForm } from "../../predictions/PickForm";
import { roomPredictionsQueryKey } from "../../predictions/predictionQueries";
import { PigFartPig } from "./PigFartPig";
import { PigFartResults } from "./PigFartResults";

const RollingDie = lazy(() => import("./RollingDie"));
const LIVE_POLL_INTERVAL = 500;

type Props = {
  prediction: Prediction;
  coin: PixelDesign | null;
  isLocked: boolean;
  canJoin: boolean;
};

/** Room players join one slot with coins, then play or watch on the same card. */
export function PigFartPanel({ prediction, coin, isLocked, canJoin }: Props) {
  if (prediction.status !== "open") {
    return null;
  }
  if (isLocked) {
    return <LivePigFart prediction={prediction} />;
  }
  const joinedCount = prediction.answers.reduce((count, answer) => count + answer.picker_count, 0);
  const playerLimit = prediction.answers.length;
  const entryAnswer = prediction.answers[0];
  const joinCountLabel = `${joinedCount}/${playerLimit} players joined`;
  if (canJoin && prediction.my_pick === null && joinedCount < playerLimit && entryAnswer) {
    return (
      <PickForm
        prediction={prediction}
        chosenAnswerId={entryAnswer.id}
        coin={coin}
        joinCountLabel={joinCountLabel}
      />
    );
  }

  return (
    <div className="space-y-3">
      <p className="mono-label text-ink-soft" aria-live="polite">
        {joinCountLabel}
      </p>
      {prediction.my_pick !== null && (
        <p className="text-ink-soft">
          You've joined with {prediction.my_pick.amount.toLocaleString("en")} coins.
        </p>
      )}
      {prediction.my_pick === null && joinedCount === playerLimit && (
        <p className="text-ink-soft">Game full</p>
      )}
    </div>
  );
}

function LivePigFart({ prediction }: { prediction: Prediction }) {
  const me = useMe();
  const queryClient = useQueryClient();
  const queryKey = ["pig-fart", prediction.id];
  const state = useQuery({
    queryKey,
    queryFn: () => fetchPigFart(prediction.id),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "finished" || status === "cancelled" ? false : LIVE_POLL_INTERVAL;
    },
  });
  const tap = useMutation({
    mutationFn: (tapCount: number) => tapPigFart(prediction.id, tapCount),
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKey, updated);
      if (updated.status === "finished") {
        void queryClient.invalidateQueries({ queryKey: roomPredictionsQueryKey(prediction.room_id) });
      }
    },
    onError: () => void state.refetch(),
  });

  const game = state.data;
  if (game?.status === "finished") {
    return <PigFartResults players={game.players} places={game.places} />;
  }
  if (game?.status === "cancelled") {
    return <p className="text-ink-soft">This game was cancelled.</p>;
  }
  if (game?.status !== "playing") {
    return state.error ? (
      <Notice tone="error">{describeApiError(state.error)}</Notice>
    ) : (
      <Loader message="Getting the pig ready..." />
    );
  }

  const playerName = game.players[game.current_player_id];
  const canTap = me.data?.id === game.current_player_id && !game.is_automatic && !tap.isPending;
  const turnStartTap = game.tap_count - (game.dice_roll - game.taps_left);
  return (
    <div className="grid justify-items-center gap-2 rounded-xl bg-surface p-4 text-center">
      <PigFartPig
        canTap={canTap}
        tapCount={game.tap_count}
        fartCount={game.safe_players.length}
        onTap={() => tap.mutate(game.tap_count)}
      />
      <div role="status">
        <p className="font-pixel text-2xl break-all">{playerName}</p>
        <p className="text-sm text-ink-soft">
          {game.is_automatic ? "Automatic taps" : "Current turn"} · {game.taps_left} taps left
        </p>
        {game.safe_players.length > 0 && (
          <p className="text-sm text-ink-soft">
            Safe: {game.safe_players.map((player) => game.players[player]).join(", ")}
          </p>
        )}
      </div>
      <div role="img" aria-label={`Die rolled ${game.dice_roll}`}>
        <Suspense fallback={<span>{game.dice_roll}</span>}>
          <RollingDie value={game.dice_roll} turn={turnStartTap} />
        </Suspense>
      </div>
      {tap.error && <Notice tone="error">{describeApiError(tap.error)}</Notice>}
    </div>
  );
}

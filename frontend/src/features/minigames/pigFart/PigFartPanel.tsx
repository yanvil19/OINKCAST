import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState } from "react";

import { ApiError, describeApiError } from "../../../api/client";
import { feedPigFart, fetchPigFart } from "../../../api/minigames";
import type { Prediction } from "../../../api/predictions";
import { Button } from "../../../components/Button";
import { Loader } from "../../../components/Loader";
import { Notice } from "../../../components/Notice";
import type { PixelDesign } from "../../../components/pixelDesign";
import { ME_QUERY_KEY, useMe } from "../../../hooks/useMe";
import { PickForm } from "../../predictions/PickForm";
import { roomPredictionsQueryKey } from "../../predictions/predictionQueries";
import { COIN_HISTORY_QUERY_KEY } from "../../profile/useCoinHistory";
import { PigFartFeedingBoard } from "./PigFartFeedingBoard";
import { EAT_MILLISECONDS } from "./PigFartPig";
import { PigFartResults } from "./PigFartResults";

const LIVE_POLL_INTERVAL = 500;

function isMissingRound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

type Props = {
  prediction: Prediction;
  coin: PixelDesign | null;
  isLocked: boolean;
  canJoin: boolean;
  onDismiss?: () => void;
};

/** Room players join one slot with coins, then play or watch on the same card. */
export function PigFartPanel({ prediction, coin, isLocked, canJoin, onDismiss }: Props) {
  if (prediction.status === "resolved") {
    return <LivePigFart prediction={prediction} />;
  }
  if (prediction.status !== "open") {
    return null;
  }
  if (isLocked) {
    return <LivePigFart prediction={prediction} onDismiss={onDismiss} />;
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

function LivePigFart({ prediction, onDismiss }: { prediction: Prediction; onDismiss?: () => void }) {
  const me = useMe();
  const queryClient = useQueryClient();
  const queryKey = ["pig-fart", prediction.id];
  const state = useQuery({
    queryKey,
    queryFn: () => fetchPigFart(prediction.id),
    retry: (failureCount, error) => !isMissingRound(error) && failureCount < 3,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === "finished" || status === "cancelled" || isMissingRound(query.state.error)) {
        return false;
      }
      return LIVE_POLL_INTERVAL;
    },
  });
  const feed = useMutation({
    mutationFn: (feedCount: number) => feedPigFart(prediction.id, feedCount),
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKey, updated);
    },
    onError: () => void state.refetch(),
  });

  const game = state.data;
  const isFinished = game?.status === "finished";
  const isCancelled = game?.status === "cancelled";
  const isUnavailable = isMissingRound(state.error);
  const confirmedFeedCount = game?.status === "playing" || isFinished ? game.feed_count : 0;
  const isFeedPending = feed.isPending && feed.variables === confirmedFeedCount;
  const feedStartedAt =
    (feed.isPending || feed.isSuccess) && feed.variables === confirmedFeedCount - 1
      ? feed.submittedAt
      : undefined;
  const fartCount = isFinished
    ? Math.max(1, game.places.length - 1)
    : game?.status === "playing"
      ? game.safe_players.length
      : 0;
  const isRecap = prediction.status === "resolved";
  const shouldRefreshSettlement = !isRecap && (isFinished || isCancelled || isUnavailable);
  const [revealedFarts, setRevealedFarts] = useState(0);
  const getRevealDelay = useEffectEvent(() =>
    feedStartedAt === undefined
      ? EAT_MILLISECONDS
      : Math.max(0, feedStartedAt + EAT_MILLISECONDS - Date.now()),
  );
  useEffect(() => {
    if (shouldRefreshSettlement) {
      void queryClient.invalidateQueries({ queryKey: roomPredictionsQueryKey(prediction.room_id) });
      void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: COIN_HISTORY_QUERY_KEY });
    }
  }, [shouldRefreshSettlement, prediction.room_id, queryClient]);

  useEffect(() => {
    if (isRecap || fartCount === 0) {
      return;
    }
    const timeout = window.setTimeout(() => setRevealedFarts(fartCount), getRevealDelay());
    return () => window.clearTimeout(timeout);
  }, [fartCount, isRecap]);

  if (isCancelled) {
    return (
      <div className="space-y-3">
        <p className="text-ink-soft">This game was cancelled.</p>
        {onDismiss && <Button onClick={onDismiss}>Done</Button>}
      </div>
    );
  }
  const hasLiveScene = game?.status === "playing" || isFinished;
  if (state.error && (isUnavailable || onDismiss !== undefined || !hasLiveScene)) {
    return (
      <div className="space-y-3">
        <Notice tone="error">{describeApiError(state.error)}</Notice>
        {onDismiss && <Button onClick={onDismiss}>Done</Button>}
      </div>
    );
  }
  if (game?.status !== "playing" && !isFinished) {
    return <Loader message="Getting the pig ready..." />;
  }

  const isMyTurn = !isFinished && me.data?.id === game.current_player_id;
  const winner = isFinished ? game.places[0] : game.safe_players[0];
  const showResult = isRecap || (isFinished ? revealedFarts === fartCount : revealedFarts > 0);
  const sceneTitle = isFinished
    ? showResult
      ? "Game finished"
      : "Piggy is chewing…"
    : isMyTurn
      ? "Your turn"
      : `${game.players[game.current_player_id]}'s turn`;
  return (
    <div className="grid justify-items-center gap-3 card-surface p-4 text-center">
      <div role="status">
        <p className="font-pixel text-2xl break-all">{sceneTitle}</p>
      </div>
      <PigFartFeedingBoard
        feedCount={game.feed_count}
        isFeedPending={isFeedPending}
        feedStartedAt={feedStartedAt}
        fartCount={fartCount}
        canFeed={isMyTurn && !feed.isPending}
        isFinished={isFinished}
        onFeed={() => feed.mutate(game.feed_count)}
      />
      {showResult &&
        (isFinished ? (
          <div className="grid justify-items-center gap-3">
            <PigFartResults players={game.players} places={game.places} />
            {onDismiss && <Button onClick={onDismiss}>Done</Button>}
          </div>
        ) : (
          winner !== undefined && (
            <p role="status" className="text-sm text-ink-soft">
              {game.players[winner]} got the first fart and wins the pool!
            </p>
          )
        ))}
      {isMyTurn && (
        <p className="text-sm text-ink-soft">Drag the food to the pig or select the food to feed it.</p>
      )}
      {feed.error && <Notice tone="error">{describeApiError(feed.error)}</Notice>}
    </div>
  );
}

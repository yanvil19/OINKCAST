import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";

import type { Me } from "../../api/me";
import { PIG_FART_KEY } from "../../api/minigames";
import { fetchPrediction, type Prediction } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import type { AnswerTotalsUpdate, RoomEvent } from "../../realtime/roomEvents";
import { useRoomSocket, type RoomSocketStatus } from "../../realtime/useRoomSocket";
import { findPredictionInLists, updatePredictionInLists } from "../predictions/predictionCache";
import { predictionListQueryKey, roomPredictionsQueryKey } from "../predictions/predictionQueries";
import type { MyResult } from "../predictions/ResultMoment";
import { COIN_HISTORY_QUERY_KEY } from "../profile/useCoinHistory";
import { ROOM_CLOSED_STATE } from "./roomClosedState";
import { MY_ROOMS_QUERY_KEY, membersQueryKey, roomQueryKey, ROOMS_QUERY_KEY } from "./roomQueries";

/**
 * Keep an open room page up to date (FRONTEND.md section 13): new totals, locks, results and
 * members change on screen as they happen. Small changes are written straight into the saved
 * data; bigger ones load that part again. A played minigame calls `onMinigamePlayed` instead
 * of `onMyResult`, so everyone watches it before seeing how their pick did.
 */
export function useRoomLiveUpdates(
  room: RoomDetail,
  onMyResult: (result: MyResult) => void,
  onMinigamePlayed: (predictionId: number) => void,
): RoomSocketStatus {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleEvent(event: RoomEvent) {
    switch (event.type) {
      case "connected":
        // The HTTP snapshot can predate even the first successful subscription.
        await refetchEverything();
        return;
      case "prediction_created":
        await queryClient.invalidateQueries({ queryKey: predictionListQueryKey(room.id, "active") });
        return;
      case "pick_made":
        updatePredictionInLists(queryClient, room.id, event.prediction_id, (prediction) =>
          withNewTotals(prediction, event.answers),
        );
        return;
      case "prediction_locked":
        updatePredictionInLists(queryClient, room.id, event.prediction_id, (prediction) => ({
          ...prediction,
          locks_at: event.locks_at,
          is_locked: true,
        }));
        return;
      case "prediction_resolved": {
        if (event.kind === "minigame") {
          const game =
            event.minigame_game ??
            findPredictionInLists(queryClient, room.id, event.prediction_id)?.minigame?.game;
          if (game !== PIG_FART_KEY) {
            onMinigamePlayed(event.prediction_id);
          }
          await refetchAfterPredictionFinished(queryClient, room.id);
          return;
        }
        // Read my pick before the lists load again: the event itself says nothing about me.
        const myResult = await findMyResult(queryClient, room.id, event);
        if (myResult !== null) {
          onMyResult(myResult);
        }
        await refetchAfterPredictionFinished(queryClient, room.id);
        return;
      }
      case "prediction_cancelled":
        // Coins moved, so my balance and history may have changed too. Events never carry
        // balances (FRONTEND.md section 9), so ask the server.
        await refetchAfterPredictionFinished(queryClient, room.id);
        return;
      case "prediction_removed":
        await queryClient.invalidateQueries({ queryKey: roomPredictionsQueryKey(room.id) });
        return;
      case "member_joined":
      case "member_left":
        updateMemberCount(queryClient, room.id, event.member_count);
        await queryClient.invalidateQueries({ queryKey: membersQueryKey(room.id) });
        if (event.type === "member_left" && event.member.id === myUserId(queryClient)) {
          // I left in another tab: this page now shows the room as a visitor would.
          await queryClient.invalidateQueries({ queryKey: roomQueryKey(room.id) });
        }
        return;
      case "room_updated":
        await queryClient.invalidateQueries({ queryKey: roomQueryKey(room.id) });
        await queryClient.invalidateQueries({ queryKey: MY_ROOMS_QUERY_KEY });
        return;
      case "room_deleted": {
        await navigate("/", { replace: true, state: ROOM_CLOSED_STATE });
        await queryClient.invalidateQueries({ queryKey: ROOMS_QUERY_KEY });
        return;
      }
      default:
        // An event this version of the page doesn't know yet.
        return;
    }
  }

  async function refetchEverything() {
    const keys = [
      roomQueryKey(room.id),
      membersQueryKey(room.id),
      roomPredictionsQueryKey(room.id),
      ME_QUERY_KEY,
    ];
    await Promise.all(
      keys.map(async (queryKey) => {
        // An initial request still in flight could return a snapshot from before the subscription.
        await queryClient.cancelQueries({ queryKey });
        await queryClient.invalidateQueries({ queryKey });
      }),
    );
  }

  return useRoomSocket({
    roomId: room.id,
    isEnabled: room.my_role !== null,
    onEvent: (event) => void handleEvent(event),
  });
}

/** Win or lose for a prediction I picked on. Null if I didn't pick, or everyone got their coins back. */
async function findMyResult(
  queryClient: QueryClient,
  roomId: number,
  event: { prediction_id: number; correct_answer_id: number; was_refunded: boolean },
): Promise<MyResult | null> {
  if (event.was_refunded) {
    return null;
  }
  // Only the pages on screen are loaded, so my pick can be on a prediction that isn't here.
  const prediction =
    findPredictionInLists(queryClient, roomId, event.prediction_id) ??
    (await askForPrediction(event.prediction_id));
  if (prediction === null || prediction.my_pick === null) {
    return null;
  }
  return {
    predictionId: prediction.id,
    question: prediction.question,
    isWin: prediction.my_pick.answer_id === event.correct_answer_id,
  };
}

async function askForPrediction(predictionId: number): Promise<Prediction | null> {
  try {
    return await fetchPrediction(predictionId);
  } catch {
    // Only the result moment is missed: the past list and the balance load the result too.
    return null;
  }
}

/** The prediction with each answer's new totals, and the coin pool they add up to. */
function withNewTotals(prediction: Prediction, newTotals: AnswerTotalsUpdate[]): Prediction {
  const answers = prediction.answers.map((answer) => {
    const update = newTotals.find((answerTotals) => answerTotals.id === answer.id);
    if (update === undefined) {
      return answer;
    }
    return { ...answer, total_coins: update.total_coins, picker_count: update.picker_count };
  });

  let totalCoinPool = 0;
  for (const answer of answers) {
    totalCoinPool += answer.total_coins;
  }
  return { ...prediction, answers, total_coin_pool: totalCoinPool };
}

async function refetchAfterPredictionFinished(queryClient: QueryClient, roomId: number) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: roomPredictionsQueryKey(roomId) }),
    queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: COIN_HISTORY_QUERY_KEY }),
  ]);
}

function updateMemberCount(queryClient: QueryClient, roomId: number, memberCount: number) {
  queryClient.setQueryData<RoomDetail>(roomQueryKey(roomId), (savedRoom) => {
    if (savedRoom === undefined) {
      return savedRoom;
    }
    return {
      ...savedRoom,
      member_count: memberCount,
      is_full: memberCount >= savedRoom.effective_member_limit,
    };
  });
}

function myUserId(queryClient: QueryClient): number | null {
  const me = queryClient.getQueryData<Me | null>(ME_QUERY_KEY);
  return me?.id ?? null;
}

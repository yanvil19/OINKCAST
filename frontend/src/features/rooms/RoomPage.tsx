import { useState } from "react";
import { useParams } from "react-router";

import { ApiError, describeApiError } from "../../api/client";
import type { Prediction } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import { BackLink } from "../../components/BackLink";
import { Notice } from "../../components/Notice";
import { ClockIcon, UsersIcon } from "../../components/Icons";
import { SegmentedControl } from "../../components/SegmentedControl";
import { MinigameReplayDialog } from "../minigames/MinigameReplayDialog";
import { useDeckPages } from "../predictions/predictionQueries";
import { ResultMoment, type MyResult } from "../predictions/ResultMoment";
import { RoomPredictions } from "../predictions/RoomPredictions";
import { InviteBox } from "./InviteBox";
import { MemberList } from "./MemberList";
import { RoomHeader } from "./RoomHeader";
import { RoomNotFound } from "./RoomNotFound";
import { RoomSectionCount } from "./RoomSectionCount";
import { useRoom } from "./roomQueries";
import { useRoomLiveUpdates } from "./useRoomLiveUpdates";

/** On phones the predictions and the members take turns (STYLES.md section 11). */
type PhoneSection = "predictions" | "members";

/**
 * /rooms/:roomId (FRONTEND.md section 8): the room's predictions in the middle, and the members
 * and invite on the side (under a "Members" switch on phones).
 */
export function RoomPage() {
  const { roomId } = useParams();
  const roomIdNumber = Number(roomId);

  if (!Number.isInteger(roomIdNumber) || roomIdNumber <= 0) {
    return <RoomNotFound />;
  }
  // A new page for each room, so nothing from the last room stays on screen.
  return <RoomLoader key={roomIdNumber} roomId={roomIdNumber} />;
}

function RoomLoader({ roomId }: { roomId: number }) {
  const room = useRoom(roomId);

  if (room.error) {
    // Private rooms I'm not in look like rooms that don't exist (SECURITY.md section 4).
    if (room.error instanceof ApiError && room.error.code === "room_not_found") {
      return <RoomNotFound />;
    }
    return <Notice tone="error">{describeApiError(room.error)}</Notice>;
  }
  if (!room.data) {
    return null;
  }
  return <RoomView room={room.data} />;
}

function RoomView({ room }: { room: RoomDetail }) {
  const [phoneSection, setPhoneSection] = useState<PhoneSection>("predictions");
  // The unfiltered first deck page has the room-wide total, even while Past or a search is open.
  const activeDeck = useDeckPages(room.id, "", 1);
  const activeCount = activeDeck.data?.[0]?.count;
  const [myResult, setMyResult] = useState<MyResult | null>(null);
  // Minigame rounds just played, oldest first: each one plays back for everyone in the room.
  const [playedRoundIds, setPlayedRoundIds] = useState<number[]>([]);
  const socketStatus = useRoomLiveUpdates(room, setMyResult, (predictionId) =>
    setPlayedRoundIds((waitingIds) => [...waitingIds, predictionId]),
  );
  const watchingPredictionId = playedRoundIds[0] ?? null;

  /** After watching a round, show how my pick did, like any other result. */
  function finishWatching(finishedPrediction: Prediction | null) {
    setPlayedRoundIds((waitingIds) => waitingIds.slice(1));
    if (finishedPrediction !== null) {
      setMyResult(resultOfMyPick(finishedPrediction));
    }
  }

  // CSS hides the section that isn't chosen, on phones only: both show side by side on desktop.
  let predictionsClasses = "";
  let sideClasses = "space-y-6";
  if (phoneSection === "predictions") {
    sideClasses = "hidden space-y-6 lg:block";
  } else {
    predictionsClasses = "hidden lg:block";
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <BackLink to="/">home</BackLink>
        <RoomHeader room={room} />
      </div>

      {watchingPredictionId !== null && (
        <MinigameReplayDialog
          key={watchingPredictionId}
          predictionId={watchingPredictionId}
          onClose={finishWatching}
        />
      )}

      {myResult !== null && (
        // A new key for each result, so a second result starts its own moment.
        <ResultMoment
          key={myResult.predictionId}
          result={myResult}
          coin={room.coin}
          onDone={() => setMyResult(null)}
        />
      )}

      {socketStatus === "reconnecting" && (
        <Notice tone="warning">Live updates paused. Trying to reconnect...</Notice>
      )}

      {room.viewer_is_admin && (
        <Notice tone="info">You're looking at this room as an Oinkcast Admin. Nothing here changes.</Notice>
      )}

      <SegmentedControl<PhoneSection>
        label="Show"
        options={[
          {
            value: "predictions",
            label: "Predictions",
            accessibleLabel: activeCount === undefined ? undefined : `Predictions, ${activeCount} ongoing`,
            trailing: <RoomSectionCount icon={<ClockIcon />} count={activeCount} description="ongoing" />,
          },
          {
            value: "members",
            label: "Members",
            accessibleLabel: `Members, ${room.member_count}`,
            trailing: <RoomSectionCount icon={<UsersIcon />} count={room.member_count} />,
          },
        ]}
        value={phoneSection}
        onChange={setPhoneSection}
        className="w-full lg:hidden"
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className={predictionsClasses}>
          <RoomPredictions room={room} activeCount={activeCount} />
        </div>
        <aside aria-label="Room members" className={sideClasses}>
          {room.invite_code !== null && <InviteBox inviteCode={room.invite_code} />}
          <MemberList room={room} />
        </aside>
      </div>
    </div>
  );
}

/** Win or lose for a finished prediction I picked on. Null if I didn't pick, or got my coins back. */
function resultOfMyPick(prediction: Prediction): MyResult | null {
  if (prediction.my_pick === null || prediction.was_refunded || prediction.status !== "resolved") {
    return null;
  }
  return {
    predictionId: prediction.id,
    question: prediction.question,
    isWin: prediction.my_pick.answer_id === prediction.correct_answer_id,
  };
}

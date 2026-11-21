import { useState } from "react";
import { useParams } from "react-router";

import { ApiError, describeApiError } from "../../api/client";
import type { RoomDetail } from "../../api/rooms";
import { Notice } from "../../components/Notice";
import { SegmentedControl, type SegmentOption } from "../../components/SegmentedControl";
import { TextLink } from "../../components/TextLink";
import { ResultMoment, type MyResult } from "../predictions/ResultMoment";
import { RoomPredictions } from "../predictions/RoomPredictions";
import { InviteBox } from "./InviteBox";
import { MemberList } from "./MemberList";
import { RoomHeader } from "./RoomHeader";
import { useRoom } from "./roomQueries";
import { useRoomLiveUpdates } from "./useRoomLiveUpdates";

/** On phones the predictions and the members take turns (STYLES.md section 11). */
type PhoneSection = "predictions" | "members";

const PHONE_SECTION_OPTIONS: SegmentOption<PhoneSection>[] = [
  { value: "predictions", label: "Predictions" },
  { value: "members", label: "Members" },
];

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
  const [myResult, setMyResult] = useState<MyResult | null>(null);
  const socketStatus = useRoomLiveUpdates(room, setMyResult);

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
      <RoomHeader room={room} />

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

      <SegmentedControl
        label="Show"
        options={PHONE_SECTION_OPTIONS}
        value={phoneSection}
        onChange={setPhoneSection}
        className="w-full lg:hidden"
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className={predictionsClasses}>
          <RoomPredictions room={room} />
        </div>
        <aside aria-label="Room members" className={sideClasses}>
          {room.invite_code !== null && <InviteBox inviteCode={room.invite_code} />}
          <MemberList room={room} />
        </aside>
      </div>
    </div>
  );
}

function RoomNotFound() {
  return (
    <section className="space-y-4">
      <p className="mono-label text-ink-faint">Room</p>
      <h1>Oink? Room not found</h1>
      <p className="text-ink-soft">
        This room doesn't exist, or it's private. Ask someone in the room for an invite link.
      </p>
      <TextLink to="/" className="inline-block">
        Back to the home page
      </TextLink>
    </section>
  );
}

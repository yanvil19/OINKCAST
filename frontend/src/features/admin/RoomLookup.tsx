import { useState, type FormEvent } from "react";

import { ApiError, describeApiError } from "../../api/client";
import type { Prediction, PredictionListState } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Notice } from "../../components/Notice";
import { SegmentedControl, type SegmentOption } from "../../components/SegmentedControl";
import { TextInput } from "../../components/TextInput";
import { TextLink } from "../../components/TextLink";
import { useRoomPredictions } from "../predictions/predictionQueries";
import { useRoom } from "../rooms/roomQueries";
import { DeleteRoomAsAdmin } from "./DeleteRoomAsAdmin";
import { PredictionAdminActions } from "./PredictionAdminActions";

const LIST_OPTIONS: SegmentOption<PredictionListState>[] = [
  { value: "active", label: "Active" },
  { value: "past", label: "Past" },
];

const STATUS_LABELS: Record<Prediction["status"], string> = {
  open: "Open",
  resolved: "Result given",
  cancelled: "Cancelled",
};

type Props = {
  onDone: (message: string) => void;
};

/**
 * Find a room by its number (in its address, /rooms/12) to delete it, or to cancel or remove one
 * of its predictions, when nobody reported it (FRONTEND.md section 20, "Moderation").
 */
export function RoomLookup({ onDone }: Props) {
  const [typedRoomNumber, setTypedRoomNumber] = useState("");
  const [roomId, setRoomId] = useState<number | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const roomNumber = Number(typedRoomNumber);
    if (!Number.isInteger(roomNumber) || roomNumber <= 0) {
      return;
    }
    setRoomId(roomNumber);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="sm:flex-1">
          <TextInput
            label="Room number"
            type="number"
            name="room-number"
            inputMode="numeric"
            min={1}
            required
            value={typedRoomNumber}
            onChange={(event) => setTypedRoomNumber(event.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary" className="sm:mt-1">
          Find room
        </Button>
      </form>
      {roomId !== null && (
        <FoundRoom key={roomId} roomId={roomId} onDone={onDone} onRoomDeleted={() => setRoomId(null)} />
      )}
    </div>
  );
}

type FoundRoomProps = Props & {
  roomId: number;
  onRoomDeleted: () => void;
};

function FoundRoom({ roomId, onDone, onRoomDeleted }: FoundRoomProps) {
  const room = useRoom(roomId);

  if (room.isPending) {
    return <p className="text-ink-soft">Looking for the room...</p>;
  }
  if (room.isError) {
    if (room.error instanceof ApiError && room.error.code === "room_not_found") {
      return <p className="text-ink-soft">There's no room with that number.</p>;
    }
    return <Notice tone="error">{describeApiError(room.error)}</Notice>;
  }

  function handleRoomDeleted(roomName: string) {
    onRoomDeleted();
    onDone(`${roomName} is deleted.`);
  }

  return (
    <Card className="space-y-6">
      <RoomSummary room={room.data} onDeleted={() => handleRoomDeleted(room.data.name)} />
      <RoomPredictionList roomId={roomId} onDone={onDone} />
    </Card>
  );
}

function RoomSummary({ room, onDeleted }: { room: RoomDetail; onDeleted: () => void }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-1">
        <p className="mono-label text-ink-faint">
          Room {room.id}, {room.visibility}
        </p>
        <h2 className="text-xl break-words">
          <TextLink to={`/rooms/${room.id}`}>{room.name}</TextLink>
        </h2>
        <p className="text-sm text-ink-soft">
          {room.member_count} of {room.member_limit} members
        </p>
      </div>
      <DeleteRoomAsAdmin roomId={room.id} roomName={room.name} onDeleted={onDeleted} />
    </div>
  );
}

function RoomPredictionList({ roomId, onDone }: { roomId: number } & Props) {
  const [listState, setListState] = useState<PredictionListState>("active");
  const predictions = useRoomPredictions(roomId, listState);
  const allPredictions = predictions.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section aria-label="Predictions in this room" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg">Predictions</h3>
        <SegmentedControl
          label="Show predictions"
          options={LIST_OPTIONS}
          value={listState}
          onChange={setListState}
        />
      </div>

      {predictions.error && <Notice tone="error">{describeApiError(predictions.error)}</Notice>}
      {predictions.isSuccess && allPredictions.length === 0 && <p className="text-ink-soft">None here.</p>}

      <ul className="divide-y divide-line">
        {allPredictions.map((prediction) => (
          <li key={prediction.id} className="space-y-3 py-4">
            <div className="space-y-1">
              <p className="mono-label text-ink-faint">
                Prediction {prediction.id}, {STATUS_LABELS[prediction.status]}
              </p>
              <p className="break-words text-ink">{prediction.question}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <PredictionAdminActions
                predictionId={prediction.id}
                isOpen={prediction.status === "open"}
                onDone={onDone}
              />
            </div>
          </li>
        ))}
      </ul>

      {predictions.hasNextPage && (
        <Button
          variant="secondary"
          className="w-full"
          disabled={predictions.isFetchingNextPage}
          onClick={() => void predictions.fetchNextPage()}
        >
          {predictions.isFetchingNextPage ? "Loading..." : "Show more"}
        </Button>
      )}
    </section>
  );
}

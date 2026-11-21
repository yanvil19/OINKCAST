import { useState } from "react";

import { describeApiError } from "../../api/client";
import type { PredictionListState } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { PlusIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { SegmentedControl, type SegmentOption } from "../../components/SegmentedControl";
import { useServerNow } from "../../hooks/useServerNow";
import { CreatePredictionForm } from "./CreatePredictionForm";
import { PredictionCard } from "./PredictionCard";
import { useRoomPredictions } from "./predictionQueries";

const LIST_OPTIONS: SegmentOption<PredictionListState>[] = [
  { value: "active", label: "Active" },
  { value: "past", label: "Past" },
];

type Props = {
  room: RoomDetail;
};

/** The room's predictions (FRONTEND.md section 9): the active ones, or the past ones with their results. */
export function RoomPredictions({ room }: Props) {
  const [listState, setListState] = useState<PredictionListState>("active");
  const [isCreating, setIsCreating] = useState(false);
  const canManage = room.my_role === "owner" || room.my_role === "mod";

  function startCreating() {
    setIsCreating(true);
    // A new prediction lands in the active list, so show that one.
    setListState("active");
  }

  return (
    <section aria-labelledby="predictions-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="predictions-heading" className="text-2xl">
          Predictions
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          {canManage && !isCreating && (
            <Button onClick={startCreating}>
              <PlusIcon />
              New prediction
            </Button>
          )}
          <SegmentedControl
            label="Show predictions"
            options={LIST_OPTIONS}
            value={listState}
            onChange={setListState}
          />
        </div>
      </div>
      {isCreating && <CreatePredictionForm room={room} onClose={() => setIsCreating(false)} />}
      {/* A new list for each choice, so each keeps its own pages and clock. */}
      <PredictionList key={listState} room={room} listState={listState} canManage={canManage} />
    </section>
  );
}

type ListProps = {
  room: RoomDetail;
  listState: PredictionListState;
  canManage: boolean;
};

function PredictionList({ room, listState, canManage }: ListProps) {
  const predictions = useRoomPredictions(room.id, listState);
  const firstPage = predictions.data?.pages[0];
  // Before the first answer, the room's own server time keeps the clock correct.
  const serverNow = useServerNow(firstPage?.server_time ?? room.server_time, predictions.dataUpdatedAt);

  if (predictions.error) {
    return <Notice tone="error">{describeApiError(predictions.error)}</Notice>;
  }
  if (!predictions.data) {
    return null;
  }

  const allPredictions = predictions.data.pages.flatMap((page) => page.items);
  if (allPredictions.length === 0) {
    return <NoPredictions listState={listState} />;
  }

  return (
    <div className="space-y-4">
      {allPredictions.map((prediction) => (
        <PredictionCard
          key={prediction.id}
          prediction={prediction}
          coin={room.coin}
          serverNow={serverNow}
          canPick={room.my_role !== null}
          canManage={canManage}
        />
      ))}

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
    </div>
  );
}

function NoPredictions({ listState }: { listState: PredictionListState }) {
  let message = "No predictions right now. Check back soon!";
  if (listState === "past") {
    message = "No finished predictions yet.";
  }
  return <p className="rounded-xl bg-surface p-6 text-center text-ink-soft">{message}</p>;
}

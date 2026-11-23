import { useCallback, useState } from "react";

import { describeApiError } from "../../api/client";
import { QUESTION_MAX_LENGTH, type PredictionListState } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { FlagIcon, PlusIcon, SearchIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { SegmentedControl, type SegmentOption } from "../../components/SegmentedControl";
import { TextInput } from "../../components/TextInput";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { useServerNow } from "../../hooks/useServerNow";
import { StartMinigameForm } from "../minigames/StartMinigameForm";
import { CreatePredictionForm } from "./CreatePredictionForm";
import { PredictionCard } from "./PredictionCard";
import { PredictionDeck } from "./PredictionDeck";
import { useRoomPredictions } from "./predictionQueries";

// Wait until the player stops typing before searching.
const SEARCH_DELAY_MS = 300;

const LIST_OPTIONS: SegmentOption<PredictionListState>[] = [
  { value: "active", label: "Active" },
  { value: "past", label: "Past" },
];

type Props = {
  room: RoomDetail;
};

/** The dialog that's open for a new prediction or minigame round, if any. */
type OpenForm = "prediction" | "minigame" | null;

/**
 * The room's predictions (FRONTEND.md section 9): the active ones, or the past ones with their
 * results. A search box finds predictions by their question, in the list that's showing.
 */
export function RoomPredictions({ room }: Props) {
  const [listState, setListState] = useState<PredictionListState>("active");
  const [openForm, setOpenForm] = useState<OpenForm>(null);
  const [typedSearch, setTypedSearch] = useState("");
  const search = useDebouncedValue(typedSearch.trim(), SEARCH_DELAY_MS);
  // Counts posted predictions, so the deck starts over at the newest one after each.
  const [postedCount, setPostedCount] = useState(0);
  const canManage = room.my_role === "owner" || room.my_role === "mod";

  function openNewForm(form: "prediction" | "minigame") {
    setOpenForm(form);
    // A new prediction (or minigame round) lands in the active list, so show that one.
    setListState("active");
  }

  function finishCreating() {
    setOpenForm(null);
    setPostedCount((count) => count + 1);
  }

  return (
    <section aria-labelledby="predictions-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="predictions-heading" className="text-2xl">
          Predictions
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          {canManage && (
            <Button onClick={() => openNewForm("prediction")}>
              <PlusIcon />
              New prediction
            </Button>
          )}
          {canManage && (
            <Button variant="secondary" onClick={() => openNewForm("minigame")}>
              <FlagIcon />
              Minigames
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
      {/* Dialogs over the room, so they can sit anywhere in the page. */}
      {openForm === "prediction" && (
        <CreatePredictionForm room={room} onPosted={finishCreating} onClose={() => setOpenForm(null)} />
      )}
      {openForm === "minigame" && (
        <StartMinigameForm room={room} onStarted={finishCreating} onClose={() => setOpenForm(null)} />
      )}
      <TextInput
        label="Search predictions"
        icon={<SearchIcon />}
        type="search"
        name="prediction-search"
        maxLength={QUESTION_MAX_LENGTH}
        value={typedSearch}
        onChange={(event) => setTypedSearch(event.target.value)}
      />
      {/* A new list for each choice, so each keeps its own pages and clock. */}
      <PredictionList
        key={listState}
        room={room}
        listState={listState}
        search={search}
        deckStartKey={`${search}-${postedCount}`}
        canManage={canManage}
      />
    </section>
  );
}

type ListProps = {
  room: RoomDetail;
  listState: PredictionListState;
  /** Only questions containing this, or "" for all. */
  search: string;
  /** Changes when the deck should start over at its first card (a new search or prediction). */
  deckStartKey: string;
  canManage: boolean;
};

/** Active predictions as a swipeable deck; past ones as a list with "Show more". */
function PredictionList({ room, listState, search, deckStartKey, canManage }: ListProps) {
  const predictions = useRoomPredictions(room.id, listState, search);
  const firstPage = predictions.data?.pages[0];
  // Before the first answer, the room's own server time keeps the clock correct.
  const serverNow = useServerNow(firstPage?.server_time ?? room.server_time, predictions.dataUpdatedAt);
  const { fetchNextPage } = predictions;
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);

  if (predictions.error) {
    return <Notice tone="error">{describeApiError(predictions.error)}</Notice>;
  }
  if (!predictions.data) {
    return null;
  }

  const allPredictions = predictions.data.pages.flatMap((page) => page.items);
  if (allPredictions.length === 0) {
    return <NoPredictions listState={listState} search={search} />;
  }

  if (listState === "active") {
    return (
      <PredictionDeck
        key={deckStartKey}
        predictions={allPredictions}
        totalCount={firstPage?.count ?? allPredictions.length}
        hasMore={predictions.hasNextPage}
        isLoadingMore={predictions.isFetchingNextPage}
        onLoadMore={loadMore}
        room={room}
        serverNow={serverNow}
        canManage={canManage}
      />
    );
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
          onClick={loadMore}
        >
          {predictions.isFetchingNextPage ? "Loading..." : "Show more"}
        </Button>
      )}
    </div>
  );
}

type NoPredictionsProps = {
  listState: PredictionListState;
  search: string;
};

function NoPredictions({ listState, search }: NoPredictionsProps) {
  let message = "No predictions right now. Check back soon!";
  if (search !== "") {
    message = `No ${listState} predictions match "${search}".`;
  } else if (listState === "past") {
    message = "No finished predictions yet.";
  }
  return <p className="rounded-xl bg-surface p-6 text-center break-words text-ink-soft">{message}</p>;
}

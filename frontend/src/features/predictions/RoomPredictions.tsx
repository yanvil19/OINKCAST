import { useCallback, useMemo, useState } from "react";

import { LONG_PAGE_SIZE } from "../../api/pagination";
import { QUESTION_MAX_LENGTH, type PredictionListState } from "../../api/predictions";
import type { RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { ClockIcon, FlagIcon, PlusIcon, SearchIcon } from "../../components/Icons";
import { LoadError } from "../../components/LoadError";
import { PagedList } from "../../components/PagedList";
import { SegmentedControl, type SegmentOption } from "../../components/SegmentedControl";
import { TextInput } from "../../components/TextInput";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { usePageNumber } from "../../hooks/usePageNumber";
import { useServerNow } from "../../hooks/useServerNow";
import { StartMinigameForm } from "../minigames/StartMinigameForm";
import { RoomSectionCount } from "../rooms/RoomSectionCount";
import { CreatePredictionForm } from "./CreatePredictionForm";
import { pageOfCard, placeInDeck } from "./deckPages";
import { PredictionCard } from "./PredictionCard";
import { PredictionDeck } from "./PredictionDeck";
import { PastPredictionSkeleton } from "./PastPredictionSkeleton";
import { useDeckPages, useRoomPredictions } from "./predictionQueries";

// Wait until the player stops typing before searching.
const SEARCH_DELAY_MS = 300;

const LIST_OPTIONS: SegmentOption<PredictionListState>[] = [
  { value: "active", label: "Active" },
  { value: "past", label: "Past" },
];

type Props = {
  room: RoomDetail;
  activeCount: number | undefined;
};

/** The dialog that's open for a new prediction or minigame round, if any. */
type OpenForm = "prediction" | "minigame" | null;

/**
 * The room's predictions (FRONTEND.md section 9): the active ones, or the past ones with their
 * results. A search box finds predictions by their question, in the list that's showing.
 */
export function RoomPredictions({ room, activeCount }: Props) {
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
        <h2 className="flex items-center gap-2 text-2xl">
          <span id="predictions-heading">Predictions</span>
          <RoomSectionCount icon={<ClockIcon />} count={activeCount} description="ongoing" />
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          {canManage && (
            <Button variant="success" onClick={() => openNewForm("prediction")}>
              <PlusIcon />
              New prediction
            </Button>
          )}
          {canManage && (
            <Button variant="success" onClick={() => openNewForm("minigame")}>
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
      {listState === "active" ? (
        <ActivePredictions
          room={room}
          search={search}
          deckStartKey={`${search}-${postedCount}`}
          canManage={canManage}
        />
      ) : (
        <PastPredictions room={room} search={search} canManage={canManage} />
      )}
    </section>
  );
}

type ListProps = {
  room: RoomDetail;
  /** Only questions containing this, or "" for all. */
  search: string;
  canManage: boolean;
};

type ActiveProps = ListProps & {
  /** Changes when the deck should start over at its first card (a new search or prediction). */
  deckStartKey: string;
};

/** Active predictions as a swipeable deck, which loads only the pages around its top card. */
function ActivePredictions({ room, search, deckStartKey, canManage }: ActiveProps) {
  const [topPage, setTopPage] = usePageNumber(deckStartKey);
  const deck = useDeckPages(room.id, search, topPage);
  const pageOfTopCard = deck.data?.[0];
  // Before the first answer, the room's own server time keeps the clock correct.
  const serverNow = useServerNow(pageOfTopCard?.server_time ?? room.server_time, deck.dataUpdatedAt);
  const predictions = useMemo(() => placeInDeck(deck.data ?? []), [deck.data]);
  const pageSize = pageOfTopCard?.page_size ?? LONG_PAGE_SIZE;
  const loadPagesAround = useCallback(
    (topIndex: number) => setTopPage(pageOfCard(topIndex, pageSize)),
    [setTopPage, pageSize],
  );

  if (deck.isLoadingError) {
    return <LoadError error={deck.error} onTryAgain={() => void deck.refetch()} />;
  }
  if (pageOfTopCard === undefined) {
    return null;
  }
  if (pageOfTopCard.count === 0) {
    return <NoPredictions listState="active" search={search} />;
  }

  return (
    <PredictionDeck
      key={deckStartKey}
      predictions={predictions}
      totalCount={pageOfTopCard.count}
      onTopIndexChange={loadPagesAround}
      room={room}
      serverNow={serverNow}
      canManage={canManage}
    />
  );
}

/** Past predictions with their results, one page at a time. */
function PastPredictions({ room, search, canManage }: ListProps) {
  const [page, goToPage] = usePageNumber(search);
  const predictions = useRoomPredictions(room.id, "past", search, page);
  const serverNow = useServerNow(
    predictions.data?.server_time ?? room.server_time,
    predictions.dataUpdatedAt,
  );

  if (predictions.isPending) {
    return <PastPredictionSkeleton />;
  }

  return (
    <PagedList
      list={predictions}
      page={page}
      onPageChange={goToPage}
      label="Past predictions"
      empty={<NoPredictions listState="past" search={search} />}
    >
      {(predictionsPage) => (
        <div className="space-y-4">
          {predictionsPage.items.map((prediction) => (
            <PredictionCard
              key={prediction.id}
              prediction={prediction}
              coin={room.coin}
              serverNow={serverNow}
              canPick={room.my_role !== null}
              canManage={canManage}
            />
          ))}
        </div>
      )}
    </PagedList>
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

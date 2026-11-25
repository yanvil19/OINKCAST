import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import { describeApiError } from "../../api/client";
import { joinPublicRoom, type RoomCard } from "../../api/rooms";
import { BackLink } from "../../components/BackLink";
import { Button } from "../../components/Button";
import { SearchIcon } from "../../components/Icons";
import { PagedList } from "../../components/PagedList";
import { TextInput } from "../../components/TextInput";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { usePageInAddress } from "../../hooks/usePageInAddress";
import { RoomCardLink } from "./RoomCardLink";
import { MY_ROOMS_QUERY_KEY, roomQueryKey, usePublicRooms } from "./roomQueries";

// Wait until the player stops typing before searching.
const SEARCH_DELAY_MS = 300;
// The server's longest room name, so longer searches can't match anything.
const ROOM_NAME_MAX_LENGTH = 40;

/** /explore (FRONTEND.md section 3): browse and join public rooms. Private rooms never show here. */
export function ExplorePage() {
  const [searchParams] = useSearchParams();
  // "Back" from a room opens the page it was on, with its search.
  const [typedSearch, setTypedSearch] = useState(searchParams.get("search") ?? "");
  const search = useDebouncedValue(typedSearch.trim(), SEARCH_DELAY_MS);
  const [page, goToPage] = usePageInAddress({ search });
  const publicRooms = usePublicRooms(search, page);

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className="space-y-4">
        <BackLink to="/">home</BackLink>
        <p className="mono-label text-ink-faint">Explore</p>
        <h1>Public rooms</h1>
        <p className="text-ink-soft">Anyone can join these rooms. Find one you like and jump in.</p>
      </div>

      <TextInput
        label="Search rooms"
        icon={<SearchIcon />}
        type="search"
        name="search"
        maxLength={ROOM_NAME_MAX_LENGTH}
        value={typedSearch}
        onChange={(event) => setTypedSearch(event.target.value)}
      />

      <PagedList
        list={publicRooms}
        page={page}
        onPageChange={goToPage}
        label="Public rooms"
        empty={<NoRoomsFound search={search} />}
      >
        {(roomsPage) => (
          <ul aria-label="Public rooms" className="space-y-3">
            {roomsPage.items.map((room) => (
              <RoomCardLink key={room.id} room={room} action={<JoinButton room={room} />} />
            ))}
          </ul>
        )}
      </PagedList>
    </div>
  );
}

function NoRoomsFound({ search }: { search: string }) {
  if (search === "") {
    return <p className="text-ink-soft">No public rooms yet. Make one and be the first!</p>;
  }
  return <p className="text-ink-soft">No public rooms match "{search}".</p>;
}

type JoinButtonProps = {
  room: RoomCard;
};

/**
 * "Join" for rooms I'm not in yet, or "Full" when there's no space. Rooms I'm in say "Joined"
 * (owners and mods already have their badge on the card).
 */
function JoinButton({ room }: JoinButtonProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const join = useMutation({
    mutationFn: () => joinPublicRoom(room.id),
    onSuccess: async (joinedRoom) => {
      queryClient.setQueryData(roomQueryKey(room.id), joinedRoom);
      await navigate(`/rooms/${room.id}`);
      await queryClient.invalidateQueries({ queryKey: MY_ROOMS_QUERY_KEY });
    },
  });

  if (room.my_role === "member") {
    return <span className="mono-label text-ink-faint">Joined</span>;
  }
  if (room.my_role !== null) {
    return null;
  }

  const isFull = room.member_count >= room.member_limit;
  if (isFull) {
    return (
      <Button variant="secondary" disabled>
        Full
      </Button>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button disabled={join.isPending} onClick={() => join.mutate()} aria-label={`Join ${room.name}`}>
        {join.isPending ? "Joining..." : "Join"}
      </Button>
      {join.error && (
        <p role="alert" className="max-w-40 text-right text-sm text-ink-soft">
          {describeApiError(join.error)}
        </p>
      )}
    </div>
  );
}

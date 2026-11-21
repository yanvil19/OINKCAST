import { describeApiError } from "../../api/client";
import type { RoomCard } from "../../api/rooms";
import { Button, ButtonLink } from "../../components/Button";
import { PlusIcon, SearchIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
import { useSiteConfig } from "../../hooks/useSiteConfig";
import { RoomCardLink } from "./RoomCardLink";
import { useMyRooms } from "./roomQueries";

/** "Your rooms" on the player home (FRONTEND.md section 3): rooms I own or joined, newest first. */
export function MyRooms() {
  const myRooms = useMyRooms();
  const rooms = myRooms.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section aria-labelledby="my-rooms-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="my-rooms-heading" className="text-2xl">
          Your rooms
        </h2>
        <div className="flex flex-wrap gap-3">
          <ButtonLink to="/explore" variant="secondary">
            <SearchIcon />
            Explore
          </ButtonLink>
          <CreateRoomButton rooms={rooms} />
        </div>
      </div>

      {myRooms.error && <Notice tone="error">{describeApiError(myRooms.error)}</Notice>}

      {myRooms.isSuccess && rooms.length === 0 && (
        <p className="text-ink-soft">
          You're not in any rooms yet. Make one for your friends, join one with an invite code, or explore the
          public rooms.
        </p>
      )}

      {rooms.length > 0 && (
        <ul aria-label="Your rooms" className="space-y-3">
          {rooms.map((room) => (
            <RoomCardLink key={room.id} room={room} />
          ))}
        </ul>
      )}

      {myRooms.hasNextPage && (
        <Button
          variant="secondary"
          className="w-full"
          disabled={myRooms.isFetchingNextPage}
          onClick={() => void myRooms.fetchNextPage()}
        >
          {myRooms.isFetchingNextPage ? "Loading..." : "Show more"}
        </Button>
      )}
    </section>
  );
}

type CreateRoomButtonProps = {
  rooms: RoomCard[];
};

/**
 * "Create room", disabled once I own the most rooms allowed (FRONTEND.md section 8). Only a
 * convenience: it counts the rooms loaded so far, and the server checks the real number.
 */
function CreateRoomButton({ rooms }: CreateRoomButtonProps) {
  const siteConfig = useSiteConfig();
  const maxOwnedRooms = siteConfig.data?.limits.max_owned_rooms;
  const ownedRoomCount = rooms.filter((room) => room.my_role === "owner").length;

  if (maxOwnedRooms !== undefined && ownedRoomCount >= maxOwnedRooms) {
    return (
      <Button disabled title={`You own ${maxOwnedRooms} rooms, the most allowed.`}>
        <PlusIcon />
        Create room
      </Button>
    );
  }

  return (
    <ButtonLink to="/rooms/new">
      <PlusIcon />
      Create room
    </ButtonLink>
  );
}

import { describeApiError } from "../../api/client";
import { Button, ButtonLink } from "../../components/Button";
import { SearchIcon } from "../../components/Icons";
import { Notice } from "../../components/Notice";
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
        <ButtonLink to="/explore" variant="secondary">
          <SearchIcon />
          Explore
        </ButtonLink>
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

import { Button, ButtonLink } from "../../components/Button";
import { PlusIcon, SearchIcon } from "../../components/Icons";
import { PagedList } from "../../components/PagedList";
import { usePageInAddress } from "../../hooks/usePageInAddress";
import { useSiteConfig } from "../../hooks/useSiteConfig";
import { RoomCardLink } from "./RoomCardLink";
import { useMyRooms } from "./roomQueries";

/** "Your rooms" on the player home (FRONTEND.md section 3): rooms I own or joined, newest first. */
export function MyRooms() {
  const [page, goToPage] = usePageInAddress();
  const myRooms = useMyRooms(page);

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
          <CreateRoomButton ownedRoomCount={myRooms.data?.owned_room_count ?? 0} />
        </div>
      </div>

      <PagedList
        list={myRooms}
        page={page}
        onPageChange={goToPage}
        label="Your rooms"
        empty={
          <p className="text-ink-soft">
            You're not in any rooms yet. Make one for your friends, join one with an invite code, or explore
            the public rooms.
          </p>
        }
      >
        {(roomsPage) => (
          <ul aria-label="Your rooms" className="space-y-3">
            {roomsPage.items.map((room) => (
              <RoomCardLink key={room.id} room={room} />
            ))}
          </ul>
        )}
      </PagedList>
    </section>
  );
}

type CreateRoomButtonProps = {
  ownedRoomCount: number;
};

/**
 * "Create room", disabled once I own the most rooms allowed (FRONTEND.md section 8). Only a
 * convenience: the server checks the number again.
 */
function CreateRoomButton({ ownedRoomCount }: CreateRoomButtonProps) {
  const siteConfig = useSiteConfig();
  const maxOwnedRooms = siteConfig.data?.limits.max_owned_rooms;

  if (maxOwnedRooms !== undefined && ownedRoomCount >= maxOwnedRooms) {
    return (
      <Button variant="success" disabled title={`You own ${maxOwnedRooms} rooms, the most allowed.`}>
        <PlusIcon />
        Create room
      </Button>
    );
  }

  return (
    <ButtonLink to="/rooms/new" variant="success">
      <PlusIcon />
      Create room
    </ButtonLink>
  );
}

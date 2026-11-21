import { useLocation } from "react-router";

import { isRecord } from "../api/client";
import type { Me } from "../api/me";
import { Notice } from "../components/Notice";
import { PiggyBankPanel } from "../features/piggybank/PiggyBankPanel";
import { JoinWithCode } from "../features/rooms/JoinWithCode";
import { MyRooms } from "../features/rooms/MyRooms";
import { useMe } from "../hooks/useMe";

/**
 * Home page (FRONTEND.md section 3): a welcome for visitors, and the player's own home once
 * logged in, with their piggy bank, daily gift box and rooms.
 */
export function HomePage() {
  const me = useMe();

  // Still asking the server who this is. Show nothing rather than the wrong welcome.
  if (me.isPending) {
    return null;
  }

  if (me.data) {
    return <PlayerHome me={me.data} meReceivedAt={me.dataUpdatedAt} />;
  }
  return <VisitorWelcome />;
}

function VisitorWelcome() {
  const location = useLocation();
  const isAccountJustClosed = isAccountClosedState(location.state);

  return (
    <section className="space-y-4">
      {isAccountJustClosed && <Notice tone="info">Your piggy bank is closed. Bye for now.</Notice>}
      <p className="mono-label text-ink-faint">Free-to-play predictions</p>
      <h1>Welcome to Oinkcast</h1>
      <p className="max-w-prose text-ink-soft">
        Make rooms with friends, ask fun questions and guess with free pixel coins.
      </p>
    </section>
  );
}

type PlayerHomeProps = {
  me: Me;
  meReceivedAt: number;
};

function PlayerHome({ me, meReceivedAt }: PlayerHomeProps) {
  const location = useLocation();
  const isRoomJustClosed = isRoomClosedState(location.state);

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        {isRoomJustClosed && <Notice tone="info">This room was closed.</Notice>}
        <p className="mono-label text-ink-faint">Home</p>
        <h1>Welcome back, {me.username}</h1>
      </section>

      <PiggyBankPanel me={me} meReceivedAt={meReceivedAt} />
      <MyRooms />
      <JoinWithCode />
    </div>
  );
}

/** True right after the room the player had open was deleted (useRoomLiveUpdates sends this along). */
function isRoomClosedState(state: unknown): boolean {
  return isRecord(state) && state.roomClosed === true;
}

/** True right after the player deleted their account (DeleteAccount sends this along). */
function isAccountClosedState(state: unknown): boolean {
  return isRecord(state) && state.accountClosed === true;
}

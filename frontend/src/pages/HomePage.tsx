import { useLocation } from "react-router";

import { isRecord } from "../api/client";
import type { Me } from "../api/me";
import { Notice } from "../components/Notice";
import { LandingPage } from "../features/landing/LandingPage";
import { PiggyBankPanel } from "../features/piggybank/PiggyBankPanel";
import { JoinWithCode } from "../features/rooms/JoinWithCode";
import { MyRooms } from "../features/rooms/MyRooms";
import { isRoomClosedState } from "../features/rooms/roomClosedState";
import { useMe } from "../hooks/useMe";

/**
 * Home page (FRONTEND.md section 3): the landing page for visitors, and the player's own home
 * once logged in, with their piggy bank, daily gift box and rooms.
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
  return <VisitorHome />;
}

function VisitorHome() {
  const location = useLocation();
  const isAccountJustClosed = isAccountClosedState(location.state);

  return (
    <div className="space-y-10">
      {isAccountJustClosed && <Notice tone="info">Your piggy bank is closed. Bye for now.</Notice>}
      <LandingPage />
    </div>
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

/** True right after the player deleted their account (DeleteAccount sends this along). */
function isAccountClosedState(state: unknown): boolean {
  return isRecord(state) && state.accountClosed === true;
}

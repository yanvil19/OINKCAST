import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";

import { saveRoomCoin } from "../../api/designs";
import type { RoomDetail } from "../../api/rooms";
import { BackLink } from "../../components/BackLink";
import { ButtonLink } from "../../components/Button";
import { Card } from "../../components/Card";
import { Notice } from "../../components/Notice";
import type { PixelDesign } from "../../components/pixelDesign";
import { PixelDesigner } from "../designer/PixelDesigner";
import { CreateRoomForm } from "./CreateRoomForm";
import { roomQueryKey } from "./roomQueries";

/**
 * /rooms/new (FRONTEND.md section 8): name the room, private or public, member limit, then
 * design its coin (or keep the default coin).
 */
export function CreateRoomPage() {
  const [createdRoom, setCreatedRoom] = useState<RoomDetail | null>(null);

  if (createdRoom === null) {
    return (
      <div className="mx-auto max-w-xl space-y-8">
        <div className="space-y-4">
          {/* Only on step 1: after it the room exists, and step 2 has its own ways on. */}
          <BackLink to="/">home</BackLink>
          <p className="mono-label text-ink-faint">New room · Step 1 of 2</p>
          <h1>Make a room</h1>
          <p className="text-ink-soft">A place for you and your friends to ask questions and make picks.</p>
        </div>
        <Card>
          <CreateRoomForm onCreated={setCreatedRoom} />
        </Card>
      </div>
    );
  }

  return <CoinStep room={createdRoom} />;
}

type CoinStepProps = {
  room: RoomDetail;
};

function CoinStep({ room }: CoinStepProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const roomPath = `/rooms/${room.id}`;

  const coinSave = useMutation({
    mutationFn: (coin: PixelDesign) => saveRoomCoin(room.id, coin),
    onSuccess: async (savedDesign) => {
      await queryClient.invalidateQueries({ queryKey: roomQueryKey(room.id) });
      // Approved coins show right away. A coin waiting for review gets a note first.
      if (savedDesign.status === "approved") {
        await navigate(roomPath);
      }
    },
  });

  if (coinSave.data && coinSave.data.status !== "approved") {
    return (
      <div className="mx-auto max-w-xl space-y-8">
        <div className="space-y-4">
          <p className="mono-label text-ink-faint">New room</p>
          <h1>Coin saved</h1>
        </div>
        <Notice tone="info">
          An Oinkcast admin will take a quick look at your coin first. Until then, {room.name} uses the
          default coin.
        </Notice>
        <ButtonLink to={roomPath}>Go to your room</ButtonLink>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <p className="mono-label text-ink-faint">New room · Step 2 of 2</p>
        <h1>Design your coin</h1>
        <p className="max-w-prose text-ink-soft">
          Everyone in {room.name} picks with this coin. You can change it later in the room settings.
        </p>
      </div>
      <PixelDesigner
        kind="coin"
        initialDesign={null}
        isSaving={coinSave.isPending}
        saveError={coinSave.error}
        onSave={(coin) => coinSave.mutate(coin)}
        otherAction={
          <ButtonLink to={roomPath} variant="secondary">
            Skip, use the default coin
          </ButtonLink>
        }
      />
    </div>
  );
}

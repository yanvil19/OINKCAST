import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { saveCoinDesign } from "../../api/coins";
import type { MyCoinDesign, RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import type { CoinPixels } from "../../components/coinArt";
import { CoinIcon } from "../../components/CoinIcon";
import { Notice } from "../../components/Notice";
import { CoinDesigner } from "../coins/CoinDesigner";
import { MY_ROOMS_QUERY_KEY, roomQueryKey } from "./roomQueries";

type Props = {
  room: RoomDetail;
};

/**
 * The room's coin (owner): what it looks like now, whether an admin still has to check the
 * newest design, and the coin designer to change it. Editing is free in V1.
 */
export function RoomCoinSettings({ room }: Props) {
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const myDesign = room.my_coin_design;

  const coinSave = useMutation({
    mutationFn: (coin: CoinPixels) => saveCoinDesign(room.id, coin),
    onSuccess: async () => {
      setIsEditing(false);
      await queryClient.invalidateQueries({ queryKey: roomQueryKey(room.id) });
      await queryClient.invalidateQueries({ queryKey: MY_ROOMS_QUERY_KEY });
    },
  });

  return (
    <Card>
      <section aria-labelledby="room-coin-heading" className="space-y-4">
        <h2 id="room-coin-heading" className="text-xl">
          Room coin
        </h2>

        {isEditing ? (
          <CoinDesigner
            initialCoin={myDesign}
            saveLabel="Save coin"
            isSaving={coinSave.isPending}
            saveError={coinSave.error}
            onSave={(coin) => coinSave.mutate(coin)}
            otherAction={
              <Button variant="secondary" onClick={() => setIsEditing(false)}>
                Close
              </Button>
            }
          />
        ) : (
          <>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex size-28 shrink-0 items-center justify-center rounded-xl bg-surface">
                <CoinIcon coin={myDesign ?? room.coin} size="large" />
              </div>
              <CoinStatus myDesign={myDesign} />
            </div>
            {coinSave.isSuccess && <Notice tone="success">Coin saved.</Notice>}
            <Button variant="secondary" onClick={() => setIsEditing(true)}>
              {myDesign === null ? "Design a coin" : "Edit coin"}
            </Button>
          </>
        )}
      </section>
    </Card>
  );
}

function CoinStatus({ myDesign }: { myDesign: MyCoinDesign | null }) {
  if (myDesign === null) {
    return <p className="text-ink-soft">This room uses the default coin.</p>;
  }
  if (myDesign.status === "pending_review") {
    return (
      <Notice tone="warning" shouldAnnounce={false}>
        An Oinkcast admin will take a quick look at this coin first. Until then, the room uses the default
        coin.
      </Notice>
    );
  }
  if (myDesign.status === "rejected") {
    return (
      <Notice tone="error" shouldAnnounce={false}>
        This coin wasn't approved, so the room uses the default coin. Try a different design.
      </Notice>
    );
  }
  return <p className="text-ink-soft">Everyone in the room picks with this coin.</p>;
}

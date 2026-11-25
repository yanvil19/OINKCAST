import { useQueryClient } from "@tanstack/react-query";

import { saveRoomCoin } from "../../api/designs";
import type { RoomDetail } from "../../api/rooms";
import type { PixelDesign } from "../../components/pixelDesign";
import { DesignSettings } from "../designer/DesignSettings";
import { MY_ROOMS_QUERY_KEY, roomQueryKey } from "./roomQueries";

type Props = {
  room: RoomDetail;
};

/** The room's coin (owner), in the room settings. */
export function RoomCoinSettings({ room }: Props) {
  const queryClient = useQueryClient();

  async function saveCoin(coin: PixelDesign) {
    await saveRoomCoin(room.id, coin);
    await queryClient.invalidateQueries({ queryKey: roomQueryKey(room.id) });
    await queryClient.invalidateQueries({ queryKey: MY_ROOMS_QUERY_KEY });
  }

  return (
    <DesignSettings kind="coin" myDesign={room.my_coin_design} shownDesign={room.coin} onSave={saveCoin} />
  );
}

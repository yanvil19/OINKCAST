import { useQueryClient } from "@tanstack/react-query";

import { saveMyFrame } from "../../api/designs";
import type { Me } from "../../api/me";
import type { PixelDesign } from "../../components/pixelDesign";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { DesignSettings } from "../designer/DesignSettings";
import { ROOMS_QUERY_KEY } from "../rooms/roomQueries";

type Props = {
  me: Me;
};

/** My pixel frame: the picture other players see next to my name, and the designer to draw it. */
export function MyFrameSettings({ me }: Props) {
  const queryClient = useQueryClient();

  async function saveFrame(frame: PixelDesign) {
    await saveMyFrame(frame);
    await queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    // The member lists show it too.
    await queryClient.invalidateQueries({ queryKey: ROOMS_QUERY_KEY });
  }

  return (
    <DesignSettings kind="frame" myDesign={me.my_frame_design} shownDesign={me.frame} onSave={saveFrame} />
  );
}

import { useState } from "react";

import { reportCoin } from "../../api/reports";
import type { RoomDetail } from "../../api/rooms";
import { TextButton } from "../../components/TextButton";
import { ReportDesignDialog } from "./ReportDesignDialog";

type Props = {
  room: RoomDetail;
};

/**
 * "Report coin" on the room page (FRONTEND.md section 11). Only for rooms with their own coin:
 * the default coin has nothing to report.
 */
export function ReportCoinButton({ room }: Props) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [wasReported, setWasReported] = useState(false);

  return (
    <>
      <TextButton className="inline-flex min-h-11 items-center text-sm" onClick={() => setIsDialogOpen(true)}>
        Report coin
      </TextButton>
      {wasReported && (
        <span role="status" className="max-w-40 text-sm text-ink-soft">
          Coin reported. An Oinkcast admin will review it.
        </span>
      )}
      {isDialogOpen && (
        <ReportDesignDialog
          title="Report this coin"
          sendReport={(report) => reportCoin(room.id, report)}
          onReported={() => {
            setWasReported(true);
            setIsDialogOpen(false);
          }}
          onClose={() => setIsDialogOpen(false)}
        />
      )}
    </>
  );
}

import { useState } from "react";

import { reportFrame } from "../../api/reports";
import type { Member, RoomDetail } from "../../api/rooms";
import { Button } from "../../components/Button";
import { FrameIcon } from "../../components/FrameIcon";
import { Modal } from "../../components/Modal";
import { useMe } from "../../hooks/useMe";
import { ReportDesignDialog } from "../reports/ReportDesignDialog";

type Props = {
  room: RoomDetail;
  member: Member;
};

/**
 * A member's frame in the member list. A frame the player drew opens bigger, with a button to
 * report it. The default piggy is only a picture.
 */
export function MemberFrame({ room, member }: Props) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  if (member.frame === null) {
    return (
      <span className="flex size-11 shrink-0 items-center justify-center">
        <FrameIcon frame={null} size="small" />
      </span>
    );
  }
  return (
    <>
      <button
        type="button"
        aria-label={`Look at ${member.user.username}'s frame`}
        title="Look at this frame"
        onClick={() => setIsDialogOpen(true)}
        className="flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-page"
      >
        <FrameIcon frame={member.frame} size="small" />
      </button>
      {isDialogOpen && (
        <MemberFrameDialog room={room} member={member} onClose={() => setIsDialogOpen(false)} />
      )}
    </>
  );
}

type DialogProps = Props & {
  onClose: () => void;
};

function MemberFrameDialog({ room, member, onClose }: DialogProps) {
  const me = useMe();
  const [isReporting, setIsReporting] = useState(false);
  const username = member.user.username;
  // Admins handle frames in the moderation queue instead.
  const canReport = member.user.id !== me.data?.id && !room.viewer_is_admin;

  if (isReporting) {
    return (
      <ReportDesignDialog
        title="Report this frame"
        thanksText={`An Oinkcast admin will take a look at ${username}'s frame.`}
        sendReport={(report) => reportFrame(room.id, member.user.id, report)}
        onClose={onClose}
      />
    );
  }

  return (
    <Modal title={`${username}'s frame`} onClose={onClose}>
      <div className="flex justify-center rounded-xl bg-surface p-6">
        <FrameIcon frame={member.frame} size="large" />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button className="sm:flex-1" onClick={onClose}>
          Close
        </Button>
        {canReport && (
          <Button variant="secondary" className="sm:flex-1" onClick={() => setIsReporting(true)}>
            Report frame
          </Button>
        )}
      </div>
    </Modal>
  );
}

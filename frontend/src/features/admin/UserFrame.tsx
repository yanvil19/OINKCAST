import { useMutation, useQueryClient } from "@tanstack/react-query";

import { rejectDesign } from "../../api/adminModeration";
import type { AdminUserDetail } from "../../api/adminUsers";
import { describeApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Notice } from "../../components/Notice";
import type { PixelDesign } from "../../components/pixelDesign";
import { adminUserQueryKey } from "./adminUserQueries";
import { DESIGN_REVIEW_TEXTS } from "./moderationLabels";
import { ReviewDesign } from "./ReviewDesign";

type Props = {
  user: AdminUserDetail;
};

/** The frame other players see, which an admin can reject without waiting for a report. */
export function UserFrame({ user }: Props) {
  const queryClient = useQueryClient();

  const rejection = useMutation({
    mutationFn: ({ frameId, frame }: { frameId: number; frame: PixelDesign }) =>
      rejectDesign("frame", frameId, frame.pixels),
    // Also after an error: the player may have saved another frame in the meantime.
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminUserQueryKey(user.id) }),
  });

  const { frame_id: frameId, frame } = user;
  return (
    <Card className="space-y-4">
      <h2 className="text-xl">Pixel frame</h2>
      {frame === null && <p className="text-ink-soft">This player has the default frame.</p>}
      {frameId !== null && frame !== null && (
        <>
          <ReviewDesign kind="frame" design={frame} />
          <Button
            variant="secondary"
            disabled={rejection.isPending}
            onClick={() => rejection.mutate({ frameId, frame })}
          >
            Reject frame
          </Button>
        </>
      )}
      {rejection.isSuccess && <Notice tone="success">{DESIGN_REVIEW_TEXTS.frame.showsDefaultNow}</Notice>}
      {rejection.error && <Notice tone="error">{describeApiError(rejection.error)}</Notice>}
    </Card>
  );
}

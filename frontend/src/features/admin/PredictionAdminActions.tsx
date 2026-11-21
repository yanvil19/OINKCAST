import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { cancelPredictionAsAdmin, removePredictionAsAdmin } from "../../api/adminModeration";
import { Button } from "../../components/Button";
import { PREDICTIONS_QUERY_KEY } from "../predictions/predictionQueries";
import { MODERATION_QUERY_KEY } from "./moderationQueries";
import { ReasonDialog } from "./ReasonDialog";

type Props = {
  predictionId: number;
  /** Only open predictions can be cancelled. Null when the page doesn't know. */
  isOpen: boolean | null;
  onDone: (message: string) => void;
};

type DialogName = "cancel" | "remove";

/**
 * "Cancel and refund" and "Remove" for one prediction (FRONTEND.md section 20). Both ask for a
 * reason. Removing hides it everywhere and refunds it first if it's still open.
 */
export function PredictionAdminActions({ predictionId, isOpen, onDone }: Props) {
  const queryClient = useQueryClient();
  const [openDialog, setOpenDialog] = useState<DialogName | null>(null);

  async function finishAction(message: string) {
    await queryClient.invalidateQueries({ queryKey: MODERATION_QUERY_KEY });
    await queryClient.invalidateQueries({ queryKey: PREDICTIONS_QUERY_KEY });
    setOpenDialog(null);
    onDone(message);
  }

  const cancellation = useMutation({
    mutationFn: (reason: string) => cancelPredictionAsAdmin(predictionId, reason),
    onSuccess: () => finishAction("Prediction cancelled. Everyone got their coins back."),
  });
  const removal = useMutation({
    mutationFn: (reason: string) => removePredictionAsAdmin(predictionId, reason),
    onSuccess: () => finishAction("Prediction removed."),
  });

  const canCancel = isOpen !== false;

  return (
    <>
      {canCancel && (
        <Button variant="secondary" onClick={() => setOpenDialog("cancel")}>
          Cancel and refund
        </Button>
      )}
      <Button variant="danger" onClick={() => setOpenDialog("remove")}>
        Remove prediction
      </Button>

      {openDialog === "cancel" && (
        <ReasonDialog
          title="Cancel this prediction?"
          confirmLabel="Cancel and refund"
          pendingLabel="Cancelling..."
          isDanger={false}
          nameToType={null}
          isPending={cancellation.isPending}
          error={cancellation.error}
          onConfirm={(reason) => cancellation.mutate(reason)}
          onClose={() => setOpenDialog(null)}
        >
          <p className="text-ink-soft">Everyone gets their coins back. It stays in the room as cancelled.</p>
        </ReasonDialog>
      )}

      {openDialog === "remove" && (
        <ReasonDialog
          title="Remove this prediction?"
          confirmLabel="Remove prediction"
          pendingLabel="Removing..."
          isDanger
          nameToType={null}
          isPending={removal.isPending}
          error={removal.error}
          onConfirm={(reason) => removal.mutate(reason)}
          onClose={() => setOpenDialog(null)}
        >
          <p className="text-ink-soft">
            It's hidden everywhere. If it's still open, it's cancelled first and everyone gets their coins
            back.
          </p>
        </ReasonDialog>
      )}
    </>
  );
}

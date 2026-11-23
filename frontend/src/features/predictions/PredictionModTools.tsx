import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { describeApiError } from "../../api/client";
import {
  cancelPrediction,
  lockPredictionNow,
  resolvePrediction,
  type Prediction,
} from "../../api/predictions";
import { Button } from "../../components/Button";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { COIN_HISTORY_QUERY_KEY } from "../profile/useCoinHistory";
import { AnswerChoice } from "./AnswerChoice";
import { replacePredictionInLists } from "./predictionCache";
import { roomPredictionsQueryKey } from "./predictionQueries";

type Props = {
  /** An open prediction (maybe already locked). */
  prediction: Prediction;
  isLocked: boolean;
};

type OpenDialog = "lock" | "resolve" | "cancel" | null;

/**
 * The owner's and mods' buttons on an open prediction (FRONTEND.md section 9): lock now, give
 * the result, or cancel. Each one asks first, because none of them can be undone. A minigame
 * gives its own result, so it has no "Give the result" (MINIGAMES.md section 2).
 */
export function PredictionModTools({ prediction, isLocked }: Props) {
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
  const closeDialog = () => setOpenDialog(null);
  const canGiveResult = prediction.kind === "question";

  return (
    <div className="space-y-3 border-t border-line pt-4">
      <p className="mono-label text-ink-faint">Mod tools</p>
      <div className="flex flex-wrap gap-2">
        {!isLocked && (
          <Button variant="secondary" onClick={() => setOpenDialog("lock")}>
            Lock now
          </Button>
        )}
        {canGiveResult && (
          <Button variant="secondary" onClick={() => setOpenDialog("resolve")}>
            Give the result
          </Button>
        )}
        <Button variant="secondary" onClick={() => setOpenDialog("cancel")}>
          Cancel prediction
        </Button>
      </div>

      {openDialog === "lock" && <LockNowDialog prediction={prediction} onClose={closeDialog} />}
      {openDialog === "resolve" && (
        <ResolveDialog prediction={prediction} isLocked={isLocked} onClose={closeDialog} />
      )}
      {openDialog === "cancel" && <CancelDialog prediction={prediction} onClose={closeDialog} />}
    </div>
  );
}

type DialogProps = {
  prediction: Prediction;
  onClose: () => void;
};

function LockNowDialog({ prediction, onClose }: DialogProps) {
  const queryClient = useQueryClient();
  const lock = useMutation({
    mutationFn: () => lockPredictionNow(prediction.id),
    onSuccess: (lockedPrediction) => {
      replacePredictionInLists(queryClient, lockedPrediction);
      onClose();
    },
  });

  return (
    <Modal title="Lock now?" onClose={onClose}>
      <p className="text-ink-soft">Picks close right away, before the timer ends.</p>
      {lock.error && <Notice tone="error">{describeApiError(lock.error)}</Notice>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button className="sm:flex-1" disabled={lock.isPending} onClick={() => lock.mutate()}>
          {lock.isPending ? "Locking..." : "Lock now"}
        </Button>
        <Button variant="secondary" className="sm:flex-1" onClick={onClose}>
          Back
        </Button>
      </div>
    </Modal>
  );
}

/**
 * Resolving or cancelling moves the prediction to the past list and hands out coins, so the
 * lists, my balance and my coin history all load again.
 */
function useRefreshAfterFinish() {
  const queryClient = useQueryClient();
  return async (finishedPrediction: Prediction) => {
    replacePredictionInLists(queryClient, finishedPrediction);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: roomPredictionsQueryKey(finishedPrediction.room_id) }),
      queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: COIN_HISTORY_QUERY_KEY }),
    ]);
  };
}

type ResolveDialogProps = DialogProps & {
  isLocked: boolean;
};

function ResolveDialog({ prediction, isLocked, onClose }: ResolveDialogProps) {
  const [correctAnswerId, setCorrectAnswerId] = useState<number | null>(null);
  const refreshAfterFinish = useRefreshAfterFinish();
  const resolve = useMutation({
    mutationFn: (answerId: number) => resolvePrediction(prediction.id, answerId),
    onSuccess: async (resolvedPrediction) => {
      onClose();
      await refreshAfterFinish(resolvedPrediction);
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (correctAnswerId === null) {
      return;
    }
    resolve.mutate(correctAnswerId);
  }

  return (
    <Modal title="Give the result" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-ink-soft">
          Which answer is correct? Rewards go out right away, and the result can't be changed.
          {!isLocked && " Picks close first."}
        </p>
        <fieldset>
          <legend className="sr-only">Correct answer</legend>
          <div className="flex flex-wrap gap-2">
            {prediction.answers.map((answer, answerIndex) => (
              <AnswerChoice
                key={answer.id}
                groupName={`correct-answer-${prediction.id}`}
                answer={answer}
                answerIndex={answerIndex}
                isChosen={answer.id === correctAnswerId}
                onChoose={() => setCorrectAnswerId(answer.id)}
              />
            ))}
          </div>
        </fieldset>
        {resolve.error && <Notice tone="error">{describeApiError(resolve.error)}</Notice>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            type="submit"
            className="sm:flex-1"
            disabled={correctAnswerId === null || resolve.isPending}
          >
            {resolve.isPending ? "Saving the result..." : "Confirm result"}
          </Button>
          <Button variant="secondary" className="sm:flex-1" onClick={onClose}>
            Back
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function CancelDialog({ prediction, onClose }: DialogProps) {
  const refreshAfterFinish = useRefreshAfterFinish();
  const cancel = useMutation({
    mutationFn: () => cancelPrediction(prediction.id),
    onSuccess: async (cancelledPrediction) => {
      onClose();
      await refreshAfterFinish(cancelledPrediction);
    },
  });

  return (
    <Modal title="Cancel this prediction?" onClose={onClose}>
      <p className="text-ink-soft">Everyone gets their coins back. This can't be undone.</p>
      {cancel.error && <Notice tone="error">{describeApiError(cancel.error)}</Notice>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          variant="danger"
          className="sm:flex-1"
          disabled={cancel.isPending}
          onClick={() => cancel.mutate()}
        >
          {cancel.isPending ? "Cancelling..." : "Cancel prediction"}
        </Button>
        <Button variant="secondary" className="sm:flex-1" onClick={onClose}>
          Keep it
        </Button>
      </div>
    </Modal>
  );
}

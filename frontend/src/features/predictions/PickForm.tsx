import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { makePick, type Prediction } from "../../api/predictions";
import { answerColorClass } from "../../components/answerColors";
import { Button } from "../../components/Button";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { TextButton } from "../../components/TextButton";
import { TextInput } from "../../components/TextInput";
import { ME_QUERY_KEY, useMe } from "../../hooks/useMe";
import { COIN_HISTORY_QUERY_KEY } from "../profile/useCoinHistory";
import { replacePredictionInLists } from "./predictionCache";

type Props = {
  prediction: Prediction;
};

type PickRequest = {
  answerId: number;
  amount: number;
};

/**
 * Make a pick (FRONTEND.md section 9): choose an answer, enter coins, confirm. After the first
 * pick the answer stays the same, and more coins can be added to it. The form shows the most
 * coins that can still go in; the server checks it all again.
 */
export function PickForm({ prediction }: Props) {
  const me = useMe();
  if (!me.data) {
    return null;
  }
  return <PickFormFields prediction={prediction} me={me.data} />;
}

type FieldsProps = Props & {
  me: Me;
};

function PickFormFields({ prediction, me }: FieldsProps) {
  const queryClient = useQueryClient();
  const myPick = prediction.my_pick;
  const [chosenAnswerId, setChosenAnswerId] = useState<number | null>(myPick?.answer_id ?? null);
  const [amountText, setAmountText] = useState("");
  const [pickToConfirm, setPickToConfirm] = useState<PickRequest | null>(null);

  const pick = useMutation({
    mutationFn: (request: PickRequest) => makePick(prediction.id, request.answerId, request.amount),
    onSuccess: async (result) => {
      replacePredictionInLists(queryClient, result.prediction);
      queryClient.setQueryData<Me>(ME_QUERY_KEY, (oldMe) => {
        if (oldMe === undefined) {
          return oldMe;
        }
        return { ...oldMe, balance: result.balance };
      });
      setAmountText("");
      setPickToConfirm(null);
      await queryClient.invalidateQueries({ queryKey: COIN_HISTORY_QUERY_KEY });
    },
    onError: () => setPickToConfirm(null),
  });

  const coinsAlreadyIn = myPick?.amount ?? 0;
  const coinsLeftUnderLimit = me.max_coins_per_pick - coinsAlreadyIn;
  const mostCoinsToAdd = Math.max(0, Math.min(me.balance, coinsLeftUnderLimit));

  if (mostCoinsToAdd === 0) {
    return <NoCoinsToAdd me={me} />;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (chosenAnswerId === null) {
      return;
    }
    setPickToConfirm({ answerId: chosenAnswerId, amount: Number(amountText) });
  }

  const chosenAnswer = prediction.answers.find((answer) => answer.id === chosenAnswerId);

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-surface p-4">
      {myPick === null ? (
        <fieldset className="space-y-2">
          <legend className="mb-2 mono-label text-ink-faint">Your answer</legend>
          <div className="flex flex-wrap gap-2">
            {prediction.answers.map((answer, answerIndex) => (
              <label
                key={answer.id}
                // The radio button itself is hidden, so the chip shows the keyboard focus.
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-page px-4 transition-colors has-checked:border-ink has-checked:bg-ink has-checked:text-page has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
              >
                <input
                  type="radio"
                  name={`answer-${prediction.id}`}
                  value={answer.id}
                  checked={answer.id === chosenAnswerId}
                  onChange={() => setChosenAnswerId(answer.id)}
                  className="sr-only"
                  required
                />
                <span className={`size-3 rounded-full border border-line ${answerColorClass(answerIndex)}`} />
                <span className="font-medium">{answer.text}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="text-sm text-ink-soft">
          You picked <span className="font-medium text-ink">{chosenAnswer?.text}</span> with{" "}
          {myPick.amount.toLocaleString("en")} coins. You can add more to it.
        </p>
      )}

      <div className="space-y-2">
        <TextInput
          label="Coins"
          type="number"
          inputMode="numeric"
          name={`coins-${prediction.id}`}
          min={1}
          max={mostCoinsToAdd}
          required
          value={amountText}
          onChange={(event) => setAmountText(event.target.value)}
        />
        <p className="text-sm text-ink-faint">
          Up to {mostCoinsToAdd.toLocaleString("en")} coins.{" "}
          <TextButton onClick={() => setAmountText(String(mostCoinsToAdd))}>Use the most</TextButton>
        </p>
      </div>

      {pick.error && <Notice tone="error">{describeApiError(pick.error)}</Notice>}

      <Button type="submit" className="w-full sm:w-auto" disabled={pick.isPending}>
        {myPick === null ? "Pick" : "Add coins"}
      </Button>

      {pickToConfirm !== null && chosenAnswer !== undefined && (
        <Modal title="Confirm your pick" onClose={() => setPickToConfirm(null)}>
          <p className="text-ink-soft">
            {myPick === null ? "Put" : "Add"}{" "}
            <span className="font-medium text-ink">{pickToConfirm.amount.toLocaleString("en")} coins</span>{" "}
            {myPick === null ? "on" : "to"} <span className="font-medium text-ink">{chosenAnswer.text}</span>?
          </p>
          {myPick === null && (
            <p className="text-sm text-ink-soft">
              You can add more coins to this answer later, but you can't switch to another answer.
            </p>
          )}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              className="sm:flex-1"
              disabled={pick.isPending}
              onClick={() => pick.mutate(pickToConfirm)}
            >
              {pick.isPending ? "Picking..." : "Confirm pick"}
            </Button>
            <Button variant="secondary" className="sm:flex-1" onClick={() => setPickToConfirm(null)}>
              Back
            </Button>
          </div>
        </Modal>
      )}
    </form>
  );
}

/** Nothing more can go in: an empty piggy bank, or the per-prediction limit is reached. */
function NoCoinsToAdd({ me }: { me: Me }) {
  if (me.balance === 0) {
    return (
      <p className="rounded-xl bg-surface p-4 text-sm text-ink-soft">
        Your piggy is empty. Come back tomorrow for your gift.
      </p>
    );
  }
  return (
    <p className="rounded-xl bg-surface p-4 text-sm text-ink-soft">
      You put in the most coins one prediction allows.
    </p>
  );
}

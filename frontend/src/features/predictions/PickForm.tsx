import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { makePick, type Prediction } from "../../api/predictions";
import { Button } from "../../components/Button";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import { TextButton } from "../../components/TextButton";
import { TextInput } from "../../components/TextInput";
import { ME_QUERY_KEY, useMe } from "../../hooks/useMe";
import { COIN_HISTORY_QUERY_KEY } from "../profile/useCoinHistory";
import { mostCoinsToAdd } from "./pickLimits";
import { replacePredictionInLists } from "./predictionCache";

type Props = {
  prediction: Prediction;
  /** The answer tapped on the card (always my pick's answer after the first pick). */
  chosenAnswerId: number | null;
};

type PickRequest = {
  answerId: number;
  amount: number;
};

/**
 * Make a pick (FRONTEND.md section 9): tap an answer on the card, enter coins, confirm. After the
 * first pick the answer stays the same, and more coins can be added to it. The form shows the
 * most coins that can still go in; the server checks it all again.
 */
export function PickForm({ prediction, chosenAnswerId }: Props) {
  const me = useMe();
  if (!me.data) {
    return null;
  }
  return <PickFormFields prediction={prediction} chosenAnswerId={chosenAnswerId} me={me.data} />;
}

type FieldsProps = Props & {
  me: Me;
};

function PickFormFields({ prediction, chosenAnswerId, me }: FieldsProps) {
  const queryClient = useQueryClient();
  const myPick = prediction.my_pick;
  const [amountText, setAmountText] = useState("");
  const [pickToConfirm, setPickToConfirm] = useState<PickRequest | null>(null);
  const [wasSentWithoutAnswer, setWasSentWithoutAnswer] = useState(false);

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

  const mostCoins = mostCoinsToAdd(me, prediction);
  if (mostCoins === 0) {
    return <NoCoinsToAdd me={me} />;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (chosenAnswerId === null) {
      setWasSentWithoutAnswer(true);
      return;
    }
    setPickToConfirm({ answerId: chosenAnswerId, amount: Number(amountText) });
  }

  const chosenAnswer = prediction.answers.find((answer) => answer.id === chosenAnswerId);

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-surface p-4">
      {myPick === null ? (
        <PickInstruction chosenAnswerText={chosenAnswer?.text ?? null} />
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
          max={mostCoins}
          required
          value={amountText}
          onChange={(event) => setAmountText(event.target.value)}
        />
        <p className="text-sm text-ink-faint">
          Up to {mostCoins.toLocaleString("en")} coins.{" "}
          <TextButton onClick={() => setAmountText(String(mostCoins))}>Use the most</TextButton>
        </p>
      </div>

      {wasSentWithoutAnswer && chosenAnswerId === null && (
        <Notice tone="error">Tap an answer above first.</Notice>
      )}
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

/** Above the coins, before the first pick: which answer the coins go on. */
function PickInstruction({ chosenAnswerText }: { chosenAnswerText: string | null }) {
  if (chosenAnswerText === null) {
    return <p className="text-sm text-ink-soft">Tap an answer above to pick it.</p>;
  }
  return (
    <p className="text-sm text-ink-soft">
      Your answer: <span className="font-medium text-ink">{chosenAnswerText}</span>
    </p>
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

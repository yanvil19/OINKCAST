import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { makePick, type Prediction } from "../../api/predictions";
import { Button } from "../../components/Button";
import { Modal } from "../../components/Modal";
import { Notice } from "../../components/Notice";
import type { PixelDesign } from "../../components/pixelDesign";
import { ME_QUERY_KEY, useMe } from "../../hooks/useMe";
import { COIN_HISTORY_QUERY_KEY } from "../profile/useCoinHistory";
import { CoinAmountField } from "./CoinAmountField";
import { chosenCoinAmount, presetsWithinPickLimit, type CoinChoice } from "./coinChoices";
import { mostCoinsToAdd } from "./pickLimits";
import { replacePredictionInLists } from "./predictionCache";

type Props = {
  prediction: Prediction;
  /** The answer tapped on the card (always my pick's answer after the first pick). */
  chosenAnswerId: number | null;
  /** The room's coin, or null for the default coin. */
  coin: PixelDesign | null;
  /** The live slot count when this form joins a minigame. */
  joinCountLabel?: string;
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
export function PickForm({ prediction, chosenAnswerId, coin, joinCountLabel }: Props) {
  const me = useMe();
  if (!me.data) {
    return null;
  }
  return (
    <PickFormFields
      prediction={prediction}
      chosenAnswerId={chosenAnswerId}
      coin={coin}
      me={me.data}
      joinCountLabel={joinCountLabel}
    />
  );
}

type FieldsProps = Props & {
  me: Me;
};

function PickFormFields({ prediction, chosenAnswerId, coin, me, joinCountLabel }: FieldsProps) {
  const queryClient = useQueryClient();
  const isJoiningGame = joinCountLabel !== undefined;
  const myPick = prediction.my_pick;
  const [coinChoice, setCoinChoice] = useState<CoinChoice | null>(null);
  const [customAmountText, setCustomAmountText] = useState("");
  const [pickToConfirm, setPickToConfirm] = useState<PickRequest | null>(null);
  const [wasSentWithoutAnswer, setWasSentWithoutAnswer] = useState(false);
  const [wasSentWithoutCoins, setWasSentWithoutCoins] = useState(false);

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
      // Start fresh: after this pick, fewer coins may be left for the same amounts.
      setCoinChoice(null);
      setCustomAmountText("");
      setPickToConfirm(null);
      await queryClient.invalidateQueries({ queryKey: COIN_HISTORY_QUERY_KEY });
    },
    onError: () => setPickToConfirm(null),
  });

  const mostCoins = mostCoinsToAdd(me, prediction);
  if (mostCoins === 0) {
    return (
      <>
        {isJoiningGame && <p className="mono-label text-ink-soft" aria-live="polite">{joinCountLabel}</p>}
        <NoCoinsToAdd me={me} />
      </>
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (chosenAnswerId === null) {
      setWasSentWithoutAnswer(true);
      return;
    }
    const amount = chosenCoinAmount(coinChoice, customAmountText);
    if (amount === null) {
      setWasSentWithoutCoins(true);
      return;
    }
    setPickToConfirm({ answerId: chosenAnswerId, amount });
  }

  const chosenAnswer = prediction.answers.find((answer) => answer.id === chosenAnswerId);
  let submitLabel = myPick === null ? "Pick" : "Add coins";
  if (isJoiningGame) {
    submitLabel = "Join";
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-surface p-4">
      {isJoiningGame ? (
        <p className="text-sm text-ink-soft">Set the coins you'll put into the game.</p>
      ) : myPick === null ? (
        <PickInstruction chosenAnswerText={chosenAnswer?.text ?? null} />
      ) : (
        <p className="text-sm text-ink-soft">
          You picked <span className="font-medium text-ink">{chosenAnswer?.text}</span> with{" "}
          {myPick.amount.toLocaleString("en")} coins. You can add more to it.
        </p>
      )}

      <CoinAmountField
        predictionId={prediction.id}
        coin={coin}
        presets={presetsWithinPickLimit(me.max_coins_per_pick)}
        mostCoins={mostCoins}
        choice={coinChoice}
        customAmountText={customAmountText}
        onChoose={setCoinChoice}
        onCustomAmountChange={setCustomAmountText}
      />

      {wasSentWithoutAnswer && chosenAnswerId === null && (
        <Notice tone="error">Tap an answer above first.</Notice>
      )}
      {wasSentWithoutCoins && coinChoice === null && (
        <Notice tone="error">Choose how many coins first.</Notice>
      )}
      {pick.error && <Notice tone="error">{describeApiError(pick.error)}</Notice>}

      <Button
        type="submit"
        variant={isJoiningGame ? "success" : "primary"}
        className={
          isJoiningGame
            ? "pixel-panel m-0! min-h-22 w-full flex-col rounded-none! font-pixel text-xl font-normal! [--button-cap-radius:0px] focus-visible:outline-offset-12 motion-safe:enabled:hover:not-active:scale-103"
            : "w-full sm:w-auto"
        }
        disabled={pick.isPending}
      >
        {submitLabel}
        {isJoiningGame && <span className="text-sm" aria-live="polite">{joinCountLabel}</span>}
      </Button>

      {pickToConfirm !== null && chosenAnswer !== undefined && (
        <Modal title={isJoiningGame ? "Join Pig Fart?" : "Confirm your pick"} onClose={() => setPickToConfirm(null)}>
          <p className="text-ink-soft">
            {isJoiningGame ? "Join with" : myPick === null ? "Put" : "Add"}{" "}
            <span className="font-medium text-ink">{pickToConfirm.amount.toLocaleString("en")} coins</span>
            {isJoiningGame ? "?" : (
              <> {myPick === null ? "on" : "to"} <span className="font-medium text-ink">{chosenAnswer.text}</span>?</>
            )}
          </p>
          {!isJoiningGame && myPick === null && (
            <p className="text-sm text-ink-soft">
              You can add more coins to this answer later, but you can't switch to another answer.
            </p>
          )}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              className="sm:flex-1"
              variant={isJoiningGame ? "success" : "primary"}
              disabled={pick.isPending}
              onClick={() => pick.mutate(pickToConfirm)}
            >
              {isJoiningGame ? "Confirm join" : pick.isPending ? "Picking..." : "Confirm pick"}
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

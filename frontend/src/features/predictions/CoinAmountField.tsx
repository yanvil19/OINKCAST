import { useId } from "react";

import { CHOICE_CHIP_CLASSES } from "../../components/choiceChip";
import { CoinIcon } from "../../components/CoinIcon";
import { joinClassNames } from "../../components/joinClassNames";
import type { PixelDesign } from "../../components/pixelDesign";
import { TextButton } from "../../components/TextButton";
import { TextInput } from "../../components/TextInput";
import { CUSTOM_COINS, type CoinChoice } from "./coinChoices";

// Amounts I can't put in right now (not enough coins, or close to the limit) stay visible but dim.
const COIN_CHIP_CLASSES = joinClassNames(
  CHOICE_CHIP_CLASSES,
  "has-disabled:cursor-not-allowed has-disabled:opacity-50",
);

type Props = {
  /** One radio group per prediction. */
  predictionId: number;
  /** The room's coin, or null for the default coin. */
  coin: PixelDesign | null;
  /** Quick amounts within my per-prediction limit. */
  presets: number[];
  /** The most coins I can still put in: my balance, or what's left under the limit. */
  mostCoins: number;
  choice: CoinChoice | null;
  customAmountText: string;
  onChoose: (choice: CoinChoice) => void;
  onCustomAmountChange: (amountText: string) => void;
};

/**
 * "Coins" on the pick form (FRONTEND.md section 9): quick amounts from 50 to 5,000 coins, or
 * "Custom" for a typed amount. "Use the most" fills Custom with the most I can put in.
 */
export function CoinAmountField({
  predictionId,
  coin,
  presets,
  mostCoins,
  choice,
  customAmountText,
  onChoose,
  onCustomAmountChange,
}: Props) {
  const groupName = useId();

  function fillTheMost() {
    onChoose(CUSTOM_COINS);
    onCustomAmountChange(String(mostCoins));
  }

  return (
    <fieldset className="space-y-3">
      <legend className="mb-3 mono-label text-ink-faint">Coins</legend>

      <div className="flex flex-wrap gap-2">
        {presets.map((presetCoins) => (
          <label key={presetCoins} className={COIN_CHIP_CLASSES}>
            <input
              type="radio"
              name={groupName}
              value={presetCoins}
              checked={choice === presetCoins}
              disabled={presetCoins > mostCoins}
              onChange={() => onChoose(presetCoins)}
              className="sr-only"
            />
            <CoinIcon coin={coin} size="small" />
            <span aria-hidden="true" className="font-pixel">
              {presetCoins.toLocaleString("en")}
            </span>
            <span className="sr-only">{presetCoins.toLocaleString("en")} coins</span>
          </label>
        ))}
        <label className={COIN_CHIP_CLASSES}>
          <input
            type="radio"
            name={groupName}
            value={CUSTOM_COINS}
            checked={choice === CUSTOM_COINS}
            onChange={() => onChoose(CUSTOM_COINS)}
            className="sr-only"
          />
          <span className="font-medium">Custom</span>
        </label>
      </div>

      {choice === CUSTOM_COINS && (
        <TextInput
          label="Coins"
          type="number"
          inputMode="numeric"
          name={`coins-${predictionId}`}
          min={1}
          max={mostCoins}
          required
          value={customAmountText}
          onChange={(event) => onCustomAmountChange(event.target.value)}
        />
      )}
      <p className="text-sm text-ink-faint">
        Up to {mostCoins.toLocaleString("en")} coins.{" "}
        {/* Tall enough for a thumb: it's the last thing above the button that makes the pick. */}
        <TextButton onClick={fillTheMost} className="inline-flex min-h-11 items-center">
          Use the most
        </TextButton>
      </p>
    </fieldset>
  );
}

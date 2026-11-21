import { Notice } from "../../components/Notice";
import { TextInput } from "../../components/TextInput";
import { coinAdjustmentLimit, parseCoinAdjustment } from "./coinAdjustment";

type Props = {
  balance: number;
  amountText: string;
  onAmountTextChange: (amountText: string) => void;
  isSuperAdmin: boolean;
};

/** The coin amount for "Adjust coins", and the balance before and after (FRONTEND.md section 20). */
export function CoinAdjustmentFields({ balance, amountText, onAmountTextChange, isSuperAdmin }: Props) {
  const amount = parseCoinAdjustment(amountText, isSuperAdmin);
  const limitText = coinAdjustmentLimit(isSuperAdmin).toLocaleString("en");

  return (
    <div className="space-y-3">
      <p className="text-ink-soft">Only to fix a mistake, never as a prize.</p>
      <div className="space-y-2">
        <TextInput
          label="Coins to add or remove"
          type="number"
          name="coin-amount"
          required
          value={amountText}
          onChange={(event) => onAmountTextChange(event.target.value)}
        />
        <p className="text-sm text-ink-faint">
          Use a minus sign to remove coins, like -50. Up to {limitText} at once.
        </p>
      </div>
      <BalancePreview balance={balance} amount={amount} />
    </div>
  );
}

function BalancePreview({ balance, amount }: { balance: number; amount: number | null }) {
  if (amount === null) {
    return <p className="text-ink-soft">Balance now: {balance.toLocaleString("en")}</p>;
  }
  const balanceAfter = balance + amount;
  if (balanceAfter < 0) {
    return (
      <Notice tone="warning" shouldAnnounce={false}>
        They only have {balance.toLocaleString("en")} coins. Remove that many or fewer.
      </Notice>
    );
  }
  return (
    <p className="text-ink-soft">
      Balance now: {balance.toLocaleString("en")}. After:{" "}
      <span className="font-medium text-ink">{balanceAfter.toLocaleString("en")}</span>
    </p>
  );
}

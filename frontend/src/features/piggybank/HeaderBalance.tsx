import { Link } from "react-router";

import type { Me } from "../../api/me";
import { CoinIcon } from "../../components/CoinIcon";

type Props = {
  me: Me;
};

/**
 * The piggy bank balance in the top bar (STYLES.md section 11), linking to the home page where
 * the piggy bank and gift box live. A dot says when the daily gift is ready.
 */
export function HeaderBalance({ me }: Props) {
  const balanceText = me.balance.toLocaleString("en");

  let label = `${balanceText} coins in your piggy bank`;
  if (me.gift_ready) {
    label = `${label}. Your daily gift is ready.`;
  }

  return (
    <Link
      to="/"
      aria-label={label}
      title={label}
      className="pixel-button relative inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md px-2 font-pixel text-ink button-hover-fill-surface"
    >
      <CoinIcon coin={null} size="small" className="shrink-0 motion-safe:animate-header-coin-spin" />
      {balanceText}
      {me.gift_ready && (
        <span aria-hidden="true" className="absolute top-2 right-0 size-2 rounded-full bg-rose" />
      )}
    </Link>
  );
}

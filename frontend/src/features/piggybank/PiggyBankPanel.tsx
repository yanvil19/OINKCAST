import { useState } from "react";

import type { Me } from "../../api/me";
import { GiftBox } from "./GiftBox";
import { PiggyBank } from "./PiggyBank";

type Props = {
  me: Me;
  meReceivedAt: number;
};

/**
 * The piggy bank and the daily gift box share a card. Opening the gift makes the piggy bounce.
 */
export function PiggyBankPanel({ me, meReceivedAt }: Props) {
  const [bounceCount, setBounceCount] = useState(0);

  return (
    <section aria-label="Piggy bank and daily gift" className="card-surface p-6 sm:p-8">
      <div className="grid items-end gap-10 sm:grid-cols-2">
        <PiggyBank balance={me.balance} bounceCount={bounceCount} />
        <GiftBox
          me={me}
          meReceivedAt={meReceivedAt}
          onCollected={() => setBounceCount((count) => count + 1)}
        />
      </div>
    </section>
  );
}

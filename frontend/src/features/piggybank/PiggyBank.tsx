import { CoinIcon } from "../../components/CoinIcon";
import { BlinkingPiggyFace, PiggyFace } from "../../components/PiggyFace";

const PIGGY_SCALE = 6;

type Props = {
  balance: number;
  /** Changes every time coins drop in: the piggy bounces again (STYLES.md section 10). */
  bounceCount: number;
};

/**
 * The player's piggy bank (STYLES.md section 7, `PiggyBank`): the pixel piggy with the balance
 * under it. It always looks the same: it blinks now and then, and turns sad when it's empty.
 */
export function PiggyBank({ balance, bounceCount }: Props) {
  const isEmpty = balance === 0;

  let bounceAnimation = "";
  if (bounceCount > 0) {
    bounceAnimation = "motion-safe:animate-piggy-bounce";
  }

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      {/* A new key restarts the bounce each time coins drop in. */}
      <div
        key={bounceCount}
        data-testid={isEmpty ? undefined : "blinking-piggy"}
        className={`text-ink ${bounceAnimation}`}
      >
        {isEmpty ? (
          <PiggyFace scale={PIGGY_SCALE} mood="sad" className="block" />
        ) : (
          <BlinkingPiggyFace scale={PIGGY_SCALE} />
        )}
      </div>

      <div className="space-y-1">
        <p className="flex items-center justify-center gap-2 font-pixel text-3xl text-ink">
          <CoinIcon coin={null} size="small" />
          {balance.toLocaleString("en")}
        </p>
        <p className="mono-label text-ink-faint">Coins in your piggy bank</p>
      </div>

      {isEmpty && (
        <p className="max-w-56 text-sm text-ink-soft">
          Your piggy is empty. Come back tomorrow for your gift.
        </p>
      )}
    </div>
  );
}

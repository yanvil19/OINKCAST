import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { ApiError, describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import { collectDailyGift, type CollectGiftResult } from "../../api/piggyBank";
import { Button } from "../../components/Button";
import { formatTimeLeft } from "../../components/formatTimeLeft";
import { Notice } from "../../components/Notice";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { useServerNow } from "../../hooks/useServerNow";
import { COIN_HISTORY_QUERY_KEY } from "../profile/useCoinHistory";
import { GiftBoxSprite } from "./GiftBoxSprite";

const GIFT_SPRITE_SCALE = 5;

type Props = {
  me: Me;
  /** When the browser got `me` (TanStack Query's `dataUpdatedAt`), for the countdown. */
  meReceivedAt: number;
  /** Called with the coins that went into the piggy bank, so the piggy can bounce. */
  onCollected: (coinsAdded: number) => void;
};

/**
 * The daily gift box (FRONTEND.md section 7). Ready: it wiggles, and opening it pops the lid and
 * drops the gift into the piggy bank. Not ready: a countdown to the next gift, 24 hours after the
 * last one was opened. The server decides when it's ready; the countdown uses the server's clock.
 */
export function GiftBox({ me, meReceivedAt, onCollected }: Props) {
  const queryClient = useQueryClient();
  const serverNow = useServerNow(me.server_time, meReceivedAt);
  const [coinsJustAdded, setCoinsJustAdded] = useState<number | null>(null);

  const collect = useMutation({
    mutationFn: collectDailyGift,
    onSuccess: (result) => {
      updateMyPiggyBank(result);
      void queryClient.invalidateQueries({ queryKey: COIN_HISTORY_QUERY_KEY });
      setCoinsJustAdded(result.coins_added);
      onCollected(result.coins_added);
    },
    onError: (error) => {
      // The gift wasn't ready after all (e.g. opened in another tab): ask for the real status.
      if (error instanceof ApiError && error.code === "gift_not_ready") {
        void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
      }
    },
  });

  function updateMyPiggyBank(result: CollectGiftResult) {
    queryClient.setQueryData<Me | null>(ME_QUERY_KEY, (oldMe) => {
      if (!oldMe) {
        return oldMe;
      }
      return {
        ...oldMe,
        balance: result.balance,
        gift_ready: result.gift_ready,
        next_gift_at: result.next_gift_at,
        server_time: result.server_time,
      };
    });
  }

  const nextGiftTime = me.next_gift_at === null ? null : Date.parse(me.next_gift_at);
  const isCountdownOver = nextGiftTime !== null && serverNow >= nextGiftTime;
  const isReady = me.gift_ready || isCountdownOver;

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <GiftBoxSprite
        scale={GIFT_SPRITE_SCALE}
        isReady={isReady && !collect.isPending}
        isOpen={coinsJustAdded !== null}
      />

      <GiftStatus
        isReady={isReady}
        coinsJustAdded={coinsJustAdded}
        timeLeft={nextGiftTime === null ? null : formatTimeLeft(nextGiftTime - serverNow)}
      />

      {isReady && (
        <Button onClick={() => collect.mutate()} disabled={collect.isPending}>
          {collect.isPending ? "Opening..." : `Open gift (${me.daily_gift_coins} coins)`}
        </Button>
      )}

      {collect.error && <Notice tone="error">{describeApiError(collect.error)}</Notice>}
    </div>
  );
}

type GiftStatusProps = {
  isReady: boolean;
  coinsJustAdded: number | null;
  /** "5h 12m" until the next gift, or null when there's no countdown. */
  timeLeft: string | null;
};

function GiftStatus({ isReady, coinsJustAdded, timeLeft }: GiftStatusProps) {
  if (isReady) {
    return <p className="mono-label text-ink">Gift ready!</p>;
  }

  return (
    <div className="space-y-1">
      {coinsJustAdded !== null && (
        <p className="font-medium text-ink" role="status">
          +{coinsJustAdded} coins in your piggy bank!
        </p>
      )}
      {timeLeft !== null && <p className="mono-label text-ink-faint">Next gift in {timeLeft}</p>}
    </div>
  );
}

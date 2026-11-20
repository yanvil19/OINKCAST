import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { describeApiError } from "../../api/client";
import type { Me } from "../../api/me";
import {
  fetchRecoveryCodeCount,
  fetchRecoveryCodes,
  makeNewRecoveryCodes,
  turnOffTwoFactor,
} from "../../api/twoFactor";
import { Button, ButtonLink } from "../../components/Button";
import { Notice } from "../../components/Notice";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { ConfirmItsYou } from "./ConfirmItsYou";
import { useConfirmedMutation } from "./useConfirmedMutation";

const RECOVERY_CODE_COUNT_QUERY_KEY = ["recovery-code-count"];

type Props = {
  me: Me;
  /** Show these recovery codes so the player can save them. */
  onShowRecoveryCodes: (codes: string[]) => void;
};

/**
 * 2FA is on: how many recovery codes are left, show them or make new ones, and turn 2FA off.
 * Each of these asks to confirm it's you first (allauth's rule).
 */
export function TwoFactorManagement({ me, onShowRecoveryCodes }: Props) {
  const queryClient = useQueryClient();
  const [isConfirmingTurnOff, setIsConfirmingTurnOff] = useState(false);

  const recoveryCodeCount = useQuery({
    queryKey: RECOVERY_CODE_COUNT_QUERY_KEY,
    queryFn: fetchRecoveryCodeCount,
  });

  const showCodes = useConfirmedMutation({
    mutationFn: fetchRecoveryCodes,
    onSuccess: onShowRecoveryCodes,
  });
  const makeNewCodes = useConfirmedMutation({
    mutationFn: makeNewRecoveryCodes,
    onSuccess: async (codes) => {
      onShowRecoveryCodes(codes);
      await queryClient.invalidateQueries({ queryKey: RECOVERY_CODE_COUNT_QUERY_KEY });
    },
  });
  const turnOff = useConfirmedMutation({
    mutationFn: turnOffTwoFactor,
    // The page shows the setup again once the server says 2FA is off.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY }),
  });

  const changeWaitingForConfirmation = [showCodes, makeNewCodes, turnOff].find(
    (change) => change.needsConfirmation,
  );
  if (changeWaitingForConfirmation !== undefined) {
    return (
      <ConfirmItsYou
        me={me}
        onConfirmed={changeWaitingForConfirmation.retry}
        onCancel={changeWaitingForConfirmation.cancel}
      />
    );
  }

  if (isConfirmingTurnOff) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl">Turn off 2FA?</h2>
        <p className="text-ink-soft">
          Logging in will only ask for your password, and your recovery codes stop working. The admin area
          stays closed to you until you set up 2FA again.
        </p>
        {turnOff.error && <Notice tone="error">{describeApiError(turnOff.error)}</Notice>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            variant="danger"
            className="sm:flex-1"
            onClick={() => turnOff.mutate()}
            disabled={turnOff.isPending}
          >
            {turnOff.isPending ? "Turning off..." : "Turn off 2FA"}
          </Button>
          <Button variant="secondary" className="sm:flex-1" onClick={() => setIsConfirmingTurnOff(false)}>
            Keep it on
          </Button>
        </div>
      </div>
    );
  }

  const recoveryCodesError = showCodes.error ?? makeNewCodes.error;

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <p className="text-ink-soft">
          Logging in asks for a code from your authenticator app after your password.
        </p>
        {me.is_admin && (
          <ButtonLink to="/admin" className="w-full">
            Go to the admin area
          </ButtonLink>
        )}
      </div>

      <div className="space-y-4">
        <h2 className="text-xl">Recovery codes</h2>
        <p className="text-ink-soft">
          Lost your phone? Each recovery code logs you in once instead of a code from the app.
          {recoveryCodeCount.data &&
            ` ${recoveryCodeCount.data.unused} of ${recoveryCodeCount.data.total} left.`}
        </p>
        {recoveryCodesError && <Notice tone="error">{describeApiError(recoveryCodesError)}</Notice>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            variant="secondary"
            className="sm:flex-1"
            onClick={() => showCodes.mutate()}
            disabled={showCodes.isPending}
          >
            Show codes
          </Button>
          <Button
            variant="secondary"
            className="sm:flex-1"
            onClick={() => makeNewCodes.mutate()}
            disabled={makeNewCodes.isPending}
          >
            Make new codes
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl">Turn off 2FA</h2>
        <Button variant="danger" className="w-full" onClick={() => setIsConfirmingTurnOff(true)}>
          Turn off 2FA
        </Button>
      </div>
    </div>
  );
}

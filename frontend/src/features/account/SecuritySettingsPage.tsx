import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { BackLink } from "../../components/BackLink";
import { Button } from "../../components/Button";
import { CardPage } from "../../components/CardPage";
import { ME_QUERY_KEY, useMe } from "../../hooks/useMe";
import { NotFoundPage } from "../../pages/NotFoundPage";
import { RecoveryCodeList } from "./RecoveryCodeList";
import { TwoFactorManagement } from "./TwoFactorManagement";
import { TwoFactorSetup } from "./TwoFactorSetup";

const PAGE_LABEL = "Account security";
// The security page opens from the account settings. Not shown while new recovery codes are on
// screen: "I saved them" is the way on from there.
const BACK_TO_ACCOUNT_SETTINGS = <BackLink to="/settings/account">account settings</BackLink>;

/**
 * /settings/security: set up and manage 2FA (FRONTEND.md section 3). In V1 only admins have 2FA
 * (they need it for the admin area), so players see the not-found page. RequireLogin has
 * already sent visitors to /login.
 */
export function SecuritySettingsPage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const [recoveryCodesToSave, setRecoveryCodesToSave] = useState<string[] | null>(null);

  if (!me.data) {
    return null;
  }

  if (!me.data.is_admin) {
    return <NotFoundPage />;
  }

  async function handleTurnedOn(recoveryCodes: string[]) {
    // Remember the codes first: once the server says 2FA is on, the page changes.
    setRecoveryCodesToSave(recoveryCodes);
    await queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
  }

  if (recoveryCodesToSave !== null) {
    return (
      <CardPage label={PAGE_LABEL} heading="Save your recovery codes">
        <p className="text-ink-soft">
          Each code logs you in once if you lose your phone. Keep them somewhere safe, like a password
          manager.
        </p>
        <RecoveryCodeList codes={recoveryCodesToSave} />
        <Button className="w-full" onClick={() => setRecoveryCodesToSave(null)}>
          I saved them
        </Button>
      </CardPage>
    );
  }

  if (!me.data.has_two_factor) {
    return (
      <CardPage backLink={BACK_TO_ACCOUNT_SETTINGS} label={PAGE_LABEL} heading="Set up 2FA">
        <TwoFactorSetup me={me.data} onTurnedOn={(codes) => void handleTurnedOn(codes)} />
      </CardPage>
    );
  }

  return (
    <CardPage backLink={BACK_TO_ACCOUNT_SETTINGS} label={PAGE_LABEL} heading="2FA is on">
      <TwoFactorManagement me={me.data} onShowRecoveryCodes={setRecoveryCodesToSave} />
    </CardPage>
  );
}

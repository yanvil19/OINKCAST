import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Navigate } from "react-router";

import type { WelcomeStepResult } from "../../api/onboarding";
import { Card } from "../../components/Card";
import { TextButton } from "../../components/TextButton";
import { ME_QUERY_KEY, useMe } from "../../hooks/useMe";
import { landingPathFor } from "../auth/landingPath";
import { useLogOut } from "../auth/useLogOut";
import { WelcomeCoins } from "./WelcomeCoins";
import { WelcomeForm } from "./WelcomeForm";

/**
 * Complete the profile, grant welcome coins, and collect any outstanding confirmations.
 */
export function WelcomePage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const [welcomeCoinsGiven, setWelcomeCoinsGiven] = useState<number | null>(null);

  function handleFinished(result: WelcomeStepResult) {
    // Remember the coins first: the new "me" says the welcome step is done, and this page sends
    // players who are done to their landing page.
    if (result.welcome_coins_given > 0) {
      setWelcomeCoinsGiven(result.welcome_coins_given);
    }
    // The server sent the updated player (new username, coins), so no need to ask again.
    queryClient.setQueryData(ME_QUERY_KEY, result.me);
  }

  if (me.isPending) {
    return null;
  }

  if (!me.data) {
    return <Navigate to="/login" replace />;
  }

  // Just finished for the first time: show the welcome coins before going on.
  if (welcomeCoinsGiven !== null) {
    return <WelcomeCoins welcomeCoins={welcomeCoinsGiven} continuePath={landingPathFor(me.data)} />;
  }

  // Done already, or only accepted new Terms (no coins to show).
  if (!me.data.onboarding.needs_onboarding) {
    return <Navigate to={landingPathFor(me.data)} replace />;
  }

  const onboarding = me.data.onboarding;
  const isFirstTime =
    onboarding.needs_age_confirmation || onboarding.needs_username || !onboarding.needs_terms;

  return (
    <section className="mx-auto max-w-md space-y-8">
      {isFirstTime ? (
        <FirstTimeHeading
          isPickingUsername={onboarding.needs_username}
          needsAgeConfirmation={onboarding.needs_age_confirmation}
        />
      ) : (
        <NewTermsHeading />
      )}

      <Card>
        <WelcomeForm onboarding={onboarding} currentCountry={me.data.country} onFinished={handleFinished} />
      </Card>

      <LogOutLine />
    </section>
  );
}

/**
 * "Wrong account? Log out". The profile page, where players usually log out, only opens after
 * the welcome step (WelcomeStepGate), so this page needs its own way out.
 */
function LogOutLine() {
  const { logOut, isLoggingOut, label } = useLogOut();

  return (
    <p className="text-ink-soft">
      Wrong account?{" "}
      <TextButton disabled={isLoggingOut} onClick={logOut}>
        {label}
      </TextButton>
    </p>
  );
}

function FirstTimeHeading({
  isPickingUsername,
  needsAgeConfirmation,
}: {
  isPickingUsername: boolean;
  needsAgeConfirmation: boolean;
}) {
  let instructions = needsAgeConfirmation ? "Confirm your age and accept the Terms, and you're in." : null;
  if (isPickingUsername) {
    instructions = "Pick a username and you're in.";
  }

  return (
    <div className="space-y-4">
      <p className="mono-label text-ink-faint">One last step</p>
      <h1>Welcome to Oinkcast!</h1>
      {instructions !== null && <p className="text-ink-soft">{instructions}</p>}
    </div>
  );
}

function NewTermsHeading() {
  return (
    <div className="space-y-4">
      <p className="mono-label text-ink-faint">Quick check</p>
      <h1>Our Terms changed</h1>
      <p className="text-ink-soft">Please read and accept the new Terms to keep playing.</p>
    </div>
  );
}

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { ApiError, describeApiError } from "../../api/client";
import type { OnboardingStatus } from "../../api/me";
import { finishWelcomeStep, type WelcomeStepAnswers, type WelcomeStepResult } from "../../api/onboarding";
import { Button } from "../../components/Button";
import { Notice } from "../../components/Notice";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { CountryField } from "../account/CountryField";
import { RegistrationConsent } from "../auth/RegistrationConsent";
import { UsernameField } from "./UsernameField";

type Props = {
  onboarding: OnboardingStatus;
  /** The country the account already has ("" for none): an email sign-up chose it on the sign-up form. */
  currentCountry: string;
  onFinished: (result: WelcomeStepResult) => void;
};

// The server's code when the AI thinks text might break the Community Rules (BACKEND.md section 7).
const USERNAME_REFUSED_CODE = "content_flagged";

/** The welcome form shows any outstanding confirmations and lets players replace a placeholder username. */
export function WelcomeForm({ onboarding, currentCountry, onFinished }: Props) {
  const queryClient = useQueryClient();
  const [username, setUsername] = useState("");
  // An email sign-up whose username Piggy refused picks the country again: it starts on theirs.
  const [country, setCountry] = useState(currentCountry);
  const [isAgeConfirmed, setIsAgeConfirmed] = useState(false);
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);

  const welcomeStep = useMutation({
    mutationFn: (answers: WelcomeStepAnswers) => finishWelcomeStep(answers),
    onSuccess: (result) => onFinished(result),
    onError: (error) => {
      // When Piggy refuses a username picked at sign-up, the server puts the account back on a
      // placeholder. Ask who the player is again: "needs_username" then shows the username field.
      if (error instanceof ApiError && error.code === USERNAME_REFUSED_CODE) {
        void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
      }
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Players who already chose a username keep it and their country.
    let chosenUsername: string | null = null;
    let chosenCountry = "";
    if (onboarding.needs_username) {
      chosenUsername = username.trim();
      chosenCountry = country;
    }

    welcomeStep.mutate({
      username: chosenUsername,
      age_confirmed: isAgeConfirmed,
      terms_accepted: hasAcceptedTerms,
      country: chosenCountry,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {onboarding.needs_username && <UsernameField value={username} onChange={setUsername} />}
      {onboarding.needs_username && <CountryField value={country} onChange={setCountry} />}

      <RegistrationConsent
        minimumAge={onboarding.minimum_age}
        ageConfirmed={isAgeConfirmed}
        onAgeChange={setIsAgeConfirmed}
        termsAccepted={hasAcceptedTerms}
        onTermsChange={setHasAcceptedTerms}
        needsAge={onboarding.needs_age_confirmation}
        needsTerms={onboarding.needs_terms}
      />

      {welcomeStep.error && <Notice tone="error">{describeApiError(welcomeStep.error)}</Notice>}

      <Button type="submit" className="w-full" disabled={welcomeStep.isPending}>
        {welcomeStep.isPending ? "Saving..." : "Let's go!"}
      </Button>
    </form>
  );
}

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { ApiError, describeApiError } from "../../api/client";
import type { OnboardingStatus } from "../../api/me";
import { finishWelcomeStep, type WelcomeStepAnswers, type WelcomeStepResult } from "../../api/onboarding";
import { Button } from "../../components/Button";
import { Checkbox } from "../../components/Checkbox";
import { Notice } from "../../components/Notice";
import { TextLink } from "../../components/TextLink";
import { ME_QUERY_KEY } from "../../hooks/useMe";
import { CountryField } from "../account/CountryField";
import { UsernameField } from "./UsernameField";

type Props = {
  onboarding: OnboardingStatus;
  /** The country the account already has ("" for none): an email sign-up chose it on the sign-up form. */
  currentCountry: string;
  onFinished: (result: WelcomeStepResult) => void;
};

// The server's code when the AI thinks text might break the Community Rules (BACKEND.md section 7).
const USERNAME_REFUSED_CODE = "content_flagged";

/**
 * The welcome step's form (FRONTEND.md section 5): "I'm at least {minimum_age} years old" and the
 * Terms, plus a username and the optional country for accounts on a placeholder username (Google
 * and Discord, or an email sign-up whose username Piggy refused). Other email sign-ups picked
 * both on the sign-up form. When only the Terms changed, it shows just the Terms checkbox.
 */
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

    // The username, age and country are only asked the first time. The server ignores them after
    // that. Email sign-ups chose both on the sign-up form, so they send none.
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

      <div>
        {onboarding.needs_age_confirmation && (
          <Checkbox
            label={`I'm at least ${onboarding.minimum_age} years old`}
            required
            checked={isAgeConfirmed}
            onChange={(event) => setIsAgeConfirmed(event.target.checked)}
          />
        )}
        <Checkbox
          label={<TermsLabel />}
          required
          checked={hasAcceptedTerms}
          onChange={(event) => setHasAcceptedTerms(event.target.checked)}
        />
      </div>

      {welcomeStep.error && <Notice tone="error">{describeApiError(welcomeStep.error)}</Notice>}

      <Button type="submit" className="w-full" disabled={welcomeStep.isPending}>
        {welcomeStep.isPending ? "Saving..." : "Let's go!"}
      </Button>
    </form>
  );
}

/** "I agree to the Terms of Service and Community Rules", with links that open in a new tab. */
function TermsLabel() {
  return (
    <>
      I agree to the{" "}
      <TextLink to="/terms" target="_blank" rel="noreferrer">
        Terms of Service
      </TextLink>{" "}
      and{" "}
      <TextLink to="/rules" target="_blank" rel="noreferrer">
        Community Rules
      </TextLink>
    </>
  );
}

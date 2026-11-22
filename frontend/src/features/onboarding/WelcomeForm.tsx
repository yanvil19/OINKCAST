import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { ApiError, describeApiError } from "../../api/client";
import type { OnboardingStatus } from "../../api/me";
import { finishWelcomeStep, type WelcomeStepAnswers, type WelcomeStepResult } from "../../api/onboarding";
import { Button } from "../../components/Button";
import { Checkbox } from "../../components/Checkbox";
import { Notice } from "../../components/Notice";
import { TextLink } from "../../components/TextLink";
import { CountryField } from "../account/CountryField";
import { UsernameField } from "./UsernameField";

type Props = {
  onboarding: OnboardingStatus;
  onFinished: (result: WelcomeStepResult) => void;
};

// The server's code when the AI thinks text might break the Community Rules (BACKEND.md section 7).
const USERNAME_REFUSED_CODE = "content_flagged";

/**
 * The welcome step's form (FRONTEND.md section 5): "I'm at least {minimum_age} years old" and the
 * Terms, plus a username and the optional country for Google and Discord accounts (email
 * sign-ups picked both on the sign-up form). When only the Terms changed, it shows just the
 * Terms checkbox.
 */
export function WelcomeForm({ onboarding, onFinished }: Props) {
  const [username, setUsername] = useState("");
  const [country, setCountry] = useState("");
  const [isAgeConfirmed, setIsAgeConfirmed] = useState(false);
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);
  // The server checks a username picked at sign-up against the Community Rules here, before
  // anyone can see it. If Piggy refuses it, the player picks another one in this form.
  const [isUsernameRefused, setIsUsernameRefused] = useState(false);
  const shouldAskForUsername = onboarding.needs_username || isUsernameRefused;

  const welcomeStep = useMutation({
    mutationFn: (answers: WelcomeStepAnswers) => finishWelcomeStep(answers),
    onSuccess: (result) => onFinished(result),
    onError: (error) => {
      if (error instanceof ApiError && error.code === USERNAME_REFUSED_CODE) {
        setIsUsernameRefused(true);
      }
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // The username, age and country are only asked the first time. The server ignores them after that.
    let chosenUsername: string | null = null;
    if (shouldAskForUsername) {
      chosenUsername = username.trim();
    }
    // Email sign-ups already chose (or skipped) their country on the sign-up form.
    let chosenCountry = "";
    if (onboarding.needs_username) {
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
      {shouldAskForUsername && <UsernameField value={username} onChange={setUsername} />}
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

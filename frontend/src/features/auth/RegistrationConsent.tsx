import { Checkbox } from "../../components/Checkbox";
import { TextLink } from "../../components/TextLink";

type Props = {
  minimumAge: number;
  ageConfirmed: boolean;
  onAgeChange: (checked: boolean) => void;
  termsAccepted: boolean;
  onTermsChange: (checked: boolean) => void;
  needsAge?: boolean;
  needsTerms?: boolean;
};

export function RegistrationConsent({
  minimumAge,
  ageConfirmed,
  onAgeChange,
  termsAccepted,
  onTermsChange,
  needsAge = true,
  needsTerms = true,
}: Props) {
  if (!needsAge && !needsTerms) {
    return null;
  }

  return (
    <div>
      {needsAge && (
        <Checkbox
          label={`I'm at least ${minimumAge} years old`}
          required
          checked={ageConfirmed}
          onChange={(event) => onAgeChange(event.target.checked)}
        />
      )}
      {needsTerms && (
        <Checkbox
          label={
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
          }
          required
          checked={termsAccepted}
          onChange={(event) => onTermsChange(event.target.checked)}
        />
      )}
    </div>
  );
}

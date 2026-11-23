import { useState } from "react";
import { Navigate } from "react-router";

import { SIGNUP_CLOSED_MESSAGE } from "../../api/auth";
import { BackLink } from "../../components/BackLink";
import { CardPage } from "../../components/CardPage";
import { Notice } from "../../components/Notice";
import { TextLink } from "../../components/TextLink";
import { useMe } from "../../hooks/useMe";
import { useSiteConfig } from "../../hooks/useSiteConfig";
import { CheckInbox } from "./CheckInbox";
import { landingPathFor } from "./landingPath";
import { ProviderLoginButtons } from "./ProviderLoginButtons";
import { SignupForm, type SignupDetails } from "./SignupForm";

/**
 * The sign-up page (FRONTEND.md section 6): Google and Discord when the server offers them, and
 * email with a username and the optional country. After an email sign-up it shows "Check your
 * inbox!". The welcome step (age and Terms, plus the username and country for Google and
 * Discord accounts) comes after the first login.
 */
export function SignupPage() {
  const me = useMe();
  const [signupDetails, setSignupDetails] = useState<SignupDetails | null>(null);

  // Already logged in, or the "Resend email" button found the email already verified.
  if (me.data) {
    return <Navigate to={landingPathFor(me.data)} replace />;
  }

  if (signupDetails !== null) {
    return <CheckInbox signupDetails={signupDetails} />;
  }

  return (
    <CardPage
      backLink={<BackLink to="/">home</BackLink>}
      label="New to Oinkcast"
      heading="Sign up"
      footer={
        <>
          Already have an account? <TextLink to="/login">Log in</TextLink>
        </>
      }
    >
      <SignupOptions onSignedUp={setSignupDetails} />
    </CardPage>
  );
}

type SignupOptionsProps = {
  onSignedUp: (details: SignupDetails) => void;
};

/** The ways to sign up, or a notice while an admin has closed registration. */
function SignupOptions({ onSignedUp }: SignupOptionsProps) {
  const siteConfig = useSiteConfig();

  // The server checks too: a sign-up while registration is closed gets `signup_closed`.
  if (siteConfig.data?.registration_open === false) {
    return <Notice tone="info">{SIGNUP_CLOSED_MESSAGE}</Notice>;
  }

  const loginProviders = siteConfig.data?.login_providers ?? [];
  return (
    <>
      <ProviderLoginButtons providers={loginProviders} />
      <SignupForm onSignedUp={onSignedUp} />
    </>
  );
}

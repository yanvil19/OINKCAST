import { useState } from "react";
import { Navigate } from "react-router";

import { SIGNUP_CLOSED_MESSAGE } from "../../api/auth";
import { BackLink } from "../../components/BackLink";
import { CardPage } from "../../components/CardPage";
import { LoadError } from "../../components/LoadError";
import { Notice } from "../../components/Notice";
import { TextLink } from "../../components/TextLink";
import { useMe } from "../../hooks/useMe";
import { useSiteConfig } from "../../hooks/useSiteConfig";
import { CheckInbox } from "./CheckInbox";
import { landingPathFor } from "./landingPath";
import { ProviderLoginButtons } from "./ProviderLoginButtons";
import { SignupForm, type SignupDetails } from "./SignupForm";

/** Email registration and verification. */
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
  if (siteConfig.isError) {
    return <LoadError error={siteConfig.error} onTryAgain={() => void siteConfig.refetch()} />;
  }
  if (siteConfig.data === undefined) {
    return null;
  }

  return (
    <>
      <ProviderLoginButtons providers={siteConfig.data.login_providers} />
      <SignupForm minimumAge={siteConfig.data.minimum_age} onSignedUp={onSignedUp} />
    </>
  );
}

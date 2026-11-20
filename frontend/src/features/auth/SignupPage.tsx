import { useState } from "react";
import { Navigate } from "react-router";

import { SIGNUP_CLOSED_MESSAGE } from "../../api/auth";
import { Card } from "../../components/Card";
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
 * email. After an email sign-up it shows "Check your inbox!". The welcome step (username, age,
 * Terms) comes after the first login, for every kind of account.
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
    <section className="mx-auto max-w-md space-y-8">
      <div className="space-y-4">
        <p className="mono-label text-ink-faint">New to Oinkcast</p>
        <h1>Sign up</h1>
      </div>

      <Card className="space-y-6">
        <SignupOptions onSignedUp={setSignupDetails} />
      </Card>

      <p className="text-ink-soft">
        Already have an account? <TextLink to="/login">Log in</TextLink>
      </p>
    </section>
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

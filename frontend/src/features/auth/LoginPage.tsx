import { Navigate, useSearchParams } from "react-router";

import { BackLink } from "../../components/BackLink";
import { CardPage } from "../../components/CardPage";
import { Notice } from "../../components/Notice";
import { TextLink } from "../../components/TextLink";
import { useMe } from "../../hooks/useMe";
import { useSiteConfig } from "../../hooks/useSiteConfig";
import { landingPathFor } from "./landingPath";
import { LoginForm } from "./LoginForm";
import { describeProviderLoginError } from "./loginMessages";
import { TWO_FACTOR_LOGIN_STEP, usePendingLoginStep } from "./pendingLoginStep";
import { ProviderLoginButtons } from "./ProviderLoginButtons";

/**
 * The login page (FRONTEND.md section 5): Google and Discord when the server offers them, and email.
 * Google and Discord logins also land back here: logged in, with `?error=<code>`, or waiting
 * for the 2FA code.
 */
export function LoginPage() {
  const me = useMe();
  const siteConfig = useSiteConfig();
  const loginStep = usePendingLoginStep();
  const [searchParams] = useSearchParams();

  // Just logged in, already logged in, or back from a Google or Discord login that worked.
  if (me.data) {
    return <Navigate to={landingPathFor(me.data)} replace />;
  }

  // Back from a Google or Discord login of an account with 2FA: the code comes next.
  if (loginStep.data === TWO_FACTOR_LOGIN_STEP) {
    return <Navigate to="/login/2fa" replace />;
  }

  const providerErrorCode = searchParams.get("error");
  const loginProviders = siteConfig.data?.login_providers ?? [];

  return (
    <CardPage
      backLink={<BackLink to="/">home</BackLink>}
      label="Welcome back"
      heading="Log in"
      footer={
        <>
          New to Oinkcast? <TextLink to="/signup">Make an account</TextLink>
        </>
      }
    >
      {providerErrorCode !== null && (
        <Notice tone="error">{describeProviderLoginError(providerErrorCode)}</Notice>
      )}
      <ProviderLoginButtons providers={loginProviders} />
      <LoginForm />
    </CardPage>
  );
}

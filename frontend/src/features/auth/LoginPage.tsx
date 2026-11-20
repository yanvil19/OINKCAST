import { Navigate, useSearchParams } from "react-router";

import type { Me } from "../../api/me";
import { Card } from "../../components/Card";
import { Notice } from "../../components/Notice";
import { TextLink } from "../../components/TextLink";
import { useMe } from "../../hooks/useMe";
import { useSiteConfig } from "../../hooks/useSiteConfig";
import { LoginForm } from "./LoginForm";
import { describeProviderLoginError } from "./loginMessages";
import { ProviderLoginButtons } from "./ProviderLoginButtons";

/**
 * The login page (FRONTEND.md section 5): Google and Discord when the server offers them, and email.
 * Google and Discord logins also land back here, logged in or with `?error=<code>`.
 */
export function LoginPage() {
  const me = useMe();
  const siteConfig = useSiteConfig();
  const [searchParams] = useSearchParams();

  // Just logged in, already logged in, or back from a Google or Discord login that worked.
  if (me.data) {
    return <Navigate to={landingPathFor(me.data)} replace />;
  }

  const providerErrorCode = searchParams.get("error");
  const loginProviders = siteConfig.data?.login_providers ?? [];

  return (
    <section className="mx-auto max-w-md space-y-8">
      <div className="space-y-4">
        <p className="mono-label text-ink-faint">Welcome back</p>
        <h1>Log in</h1>
      </div>

      <Card className="space-y-6">
        {providerErrorCode !== null && (
          <Notice tone="error">{describeProviderLoginError(providerErrorCode)}</Notice>
        )}
        <ProviderLoginButtons providers={loginProviders} />
        <LoginForm />
      </Card>

      <p className="text-ink-soft">
        New to Oinkcast? <TextLink to="/signup">Make an account</TextLink>
      </p>
    </section>
  );
}

/** Where each account type lands after logging in: admins on their dashboard, players at home. */
function landingPathFor(me: Me): string {
  // is_admin is also true for the Super Admin.
  if (me.is_admin) {
    return "/admin";
  }
  return "/";
}

import { BackLink } from "../../components/BackLink";
import { Card } from "../../components/Card";
import { TextLink } from "../../components/TextLink";
import { useMe } from "../../hooks/useMe";
import { CountrySettings } from "./CountrySettings";
import { DeleteAccount } from "./DeleteAccount";
import { EmailSettings } from "./EmailSettings";
import { PasswordSettings } from "./PasswordSettings";
import { UsernameSettings } from "./UsernameSettings";

/**
 * /settings/account (FRONTEND.md section 6): change the username, the optional country, the
 * password and email, and delete the account. RequireLogin has already sent visitors to /login.
 */
export function AccountSettingsPage() {
  const me = useMe();

  if (!me.data) {
    return null;
  }

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <div className="space-y-4">
        <BackLink to="/profile">your profile</BackLink>
        <p className="mono-label text-ink-faint">Account settings</p>
        <h1>Your account</h1>
      </div>

      <Card>
        <UsernameSettings me={me.data} />
      </Card>
      <Card>
        <CountrySettings me={me.data} />
      </Card>
      <Card>
        <PasswordSettings me={me.data} />
      </Card>
      <Card>
        <EmailSettings me={me.data} />
      </Card>
      {me.data.is_admin && (
        <Card className="space-y-4">
          <h2 className="text-xl">Two-factor login</h2>
          <p className="text-ink-soft">
            Admins log in with a code from an authenticator app. Manage it on the{" "}
            <TextLink to="/settings/security">security page</TextLink>.
          </p>
        </Card>
      )}
      <Card>
        <DeleteAccount me={me.data} />
      </Card>
    </div>
  );
}

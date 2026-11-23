import { useSiteConfig } from "../../hooks/useSiteConfig";
import { LegalList, LegalPage, LegalSection } from "./LegalPage";

/**
 * /privacy: the Privacy Policy draft. PROJECT-PROTECTION.md section 12: what data is collected,
 * why, how long it's kept and how to delete an account, following the Philippines' Data Privacy
 * Act of 2012. The facts come from SECURITY.md section 16 and BACKEND.md section 5 ("Accounts").
 */
export function PrivacyPage() {
  const siteConfig = useSiteConfig();

  if (!siteConfig.data) {
    return null;
  }

  return (
    <LegalPage label="Legal" heading="Privacy Policy" isDraft>
      <p>
        Oinkcast collects as little as it can. This page explains what we keep, why, and how to remove it. We
        follow the Philippines' Data Privacy Act of 2012.
      </p>

      <LegalSection heading="What we collect">
        <LegalList
          items={[
            "Your email address, and your Google or Discord account ID if you log in with them.",
            "Your username, and your profile picture if Google or Discord gives us one.",
            "When you confirmed your age and accepted the Terms. We never ask for your date of birth.",
            "Your country, only if you choose to share it. We never work it out from your IP address or your Google or Discord account.",
            "What you do in the game: rooms, predictions, picks, coin history, coin designs and reports you send.",
            "When you were last active, to count active players.",
          ]}
        />
      </LegalSection>

      <LegalSection heading="Why we collect it">
        <LegalList
          items={[
            "To log you in and keep your account safe.",
            "To run the game: your piggy bank, rooms and predictions.",
            "To send account emails, like verifying your email or resetting your password.",
            "To keep rooms friendly, for example by checking usernames and public room text.",
            "To light up one pixel of your country on the home page's world map while you're online, if you shared it. The map only counts players per country: it never shows who you are or where exactly you are.",
          ]}
        />
      </LegalSection>

      <LegalSection heading="Who sees it">
        <p>
          Other players only see your username and profile picture, never your email. A few services help us
          run Oinkcast: hosting providers, Brevo for emails, and Google's Gemini for the AI checks of
          usernames, public room text and coin designs, and for the prediction helper. We use Gemini's free
          plan, so Google may use what we send it to improve its products. We never send it your email.
        </p>
      </LegalSection>

      <LegalSection heading="How long we keep it">
        <p>
          We keep your data while you have an account. When you delete your account, your email, username,
          profile picture, country, password and logins are removed. Your picks and coin history stay, without
          your name, so other players' coin totals still add up.
        </p>
      </LegalSection>

      <LegalSection heading="Your choices">
        <p>
          You can change your username, email and country, stop sharing your country, or delete your account,
          in your account settings. To ask what we keep about you, or to fix it, write to{" "}
          {siteConfig.data.support_email}.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

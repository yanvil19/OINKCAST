import { useSiteConfig } from "../../hooks/useSiteConfig";
import { LegalList, LegalPage, LegalSection } from "./LegalPage";

/**
 * /privacy: the Privacy Policy. PROJECT-PROTECTION.md section 12: what data is collected, why,
 * how long it's kept and how to delete an account, following the Philippines' Data Privacy Act
 * of 2012. The facts come from SECURITY.md section 16 and BACKEND.md section 5 ("Accounts").
 */
export function PrivacyPage() {
  const siteConfig = useSiteConfig();

  if (!siteConfig.data) {
    return null;
  }

  return (
    <LegalPage label="Legal" heading="Privacy Policy">
      <p>
        Oinkcast collects as little as it can. This page explains what we keep, why, and how to remove it. We
        follow the Philippines' Data Privacy Act of 2012.
      </p>

      <LegalSection heading="What we collect">
        <LegalList
          items={[
            "Your email address, and your Google or Discord account ID if you log in with them. We don't keep the rest of your Google or Discord profile, like your name.",
            "Your username, and your profile picture if Google or Discord gives us one.",
            "When you confirmed your age and accepted the Terms. We never ask for your date of birth.",
            "Your country, only if you choose to share it. We never work it out from your IP address or your Google or Discord account.",
            "What you do in the game: rooms, predictions, picks, coin history, the coins and the pixel frame you draw, reports you send, and how often you use the AI features.",
            "If you turn on two-factor login: the secret your authenticator app uses and your recovery codes.",
            "When you were last active, to count active players and players online now.",
            "Your IP address, for a short time: to slow down repeated login tries, and in our hosting providers' logs.",
          ]}
        />
      </LegalSection>

      <LegalSection heading="Why we collect it">
        <LegalList
          items={[
            "To log you in and keep your account safe.",
            "To run the game: your piggy bank, rooms and predictions.",
            "To send account emails, like verifying your email or resetting your password.",
            "To keep Oinkcast friendly and fair, for example by checking usernames, public room text, coin designs and pixel frames.",
            "To light up one pixel of your country on the home page's world map while you're online, if you shared it. The map only counts players per country: it never shows who you are or where exactly you are.",
          ]}
        />
      </LegalSection>

      <LegalSection heading="Who sees it">
        <p>
          Other players see your username, profile picture and pixel frame. In rooms you share, they also see
          your role, when you joined and the predictions you post. They never see your email, your country,
          your coins or your picks. A frame that waits for an admin is only seen by you and Oinkcast Admins.
        </p>
        <p>
          Oinkcast Admins can see your account, including your email and coin history, to help you and keep
          the game fair.
        </p>
        <p>
          A few services help us run Oinkcast: hosting providers, Brevo for emails, Google and Discord if you
          log in with them, and Google's Gemini for the AI checks of usernames, public room text, coin designs
          and pixel frames, and for the prediction helper. We use Gemini's free plan, so Google may use what
          we send it to improve its products. We never send it your email.
        </p>
      </LegalSection>

      <LegalSection heading="Cookies">
        <p>
          Oinkcast only uses the cookies it needs: one keeps you logged in, and one protects your forms from
          other websites. Your browser also remembers your light or dark theme and, while you log in, an
          invite link you opened. There are no ads, analytics or tracking cookies.
        </p>
      </LegalSection>

      <LegalSection heading="How long we keep it">
        <p>
          We keep your data while you have an account. When you delete your account, your email, username,
          profile picture, pixel frame, country, password, Google and Discord logins and two-factor login are
          removed, and rooms you own are deleted. Your picks, coin history and the reports you sent stay,
          without your name, so other players' coin totals still add up.
        </p>
      </LegalSection>

      <LegalSection heading="Your choices">
        <p>
          You can change your username, email, password and country, stop sharing your country, or delete your
          account, in your account settings. You can change your pixel frame on your profile. To ask what we
          keep about you, or to fix it, write to {siteConfig.data.support_email}.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

import { TextLink } from "../../components/TextLink";
import { useSiteConfig } from "../../hooks/useSiteConfig";
import { COINS_DISCLAIMER } from "./coinsDisclaimer";
import { LegalList, LegalPage, LegalSection } from "./LegalPage";

/**
 * /terms: the Terms of Service draft. PROJECT-PROTECTION.md section 12 lists what it must say:
 * coins are free with no value, no buying, selling or trading coins, no real-money deals through
 * the site, owners and mods decide results, the minimum age, bans, and that coins can be changed.
 */
export function TermsPage() {
  const siteConfig = useSiteConfig();

  if (!siteConfig.data) {
    return null;
  }
  const { minimum_age: minimumAge, support_email: supportEmail } = siteConfig.data;

  return (
    <LegalPage label="Legal" heading="Terms of Service" isDraft>
      <p>
        Welcome to Oinkcast, a free prediction game for friends and communities. By using Oinkcast you agree
        to these Terms and to the <TextLink to="/rules">Community Rules</TextLink>.
      </p>

      <LegalSection heading="Who can play">
        <p>
          You must be at least {minimumAge} years old to use Oinkcast. Every new account confirms this in the
          welcome step.
        </p>
      </LegalSection>

      <LegalSection heading="Coins are free game points">
        <p>{COINS_DISCLAIMER}</p>
        <LegalList
          items={[
            "Coins only come from the welcome coins, the daily gift, rewards and refunds in predictions, and fixes of mistakes by Oinkcast.",
            "You can't buy coins, and you can't sell, send, gift or trade them to anyone.",
            "Oinkcast can change, fix or reset coin balances, for example to undo a mistake or cheating.",
          ]}
        />
      </LegalSection>

      <LegalSection heading="No real money">
        <p>
          Don't use Oinkcast to track or settle anything that involves real money or prizes, like "whoever is
          wrong pays 100 pesos". Rooms can't offer prizes of value for predictions.
        </p>
      </LegalSection>

      <LegalSection heading="Owners and mods decide results">
        <p>
          Each room's owner and mods post the predictions and pick the correct answers. Oinkcast doesn't
          decide results and isn't responsible for disagreements about them. When a result is unclear, the
          owner or a mod can cancel the prediction, and everyone gets their coins back.
        </p>
      </LegalSection>

      <LegalSection heading="Your account">
        <LegalList
          items={[
            "Keep your login details safe. You're responsible for what happens on your account.",
            "Oinkcast can ban accounts that break these Terms or the Community Rules.",
            "You can delete your account at any time in your account settings.",
          ]}
        />
      </LegalSection>

      <LegalSection heading="Changes to these Terms">
        <p>
          When these Terms change, you'll be asked to accept the new version on your next visit before you
          keep playing.
        </p>
      </LegalSection>

      <LegalSection heading="Questions">
        <p>Write to {supportEmail}.</p>
      </LegalSection>
    </LegalPage>
  );
}

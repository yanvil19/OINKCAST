import { LegalList, LegalPage, LegalSection } from "./LegalPage";

/**
 * /rules: the Community Rules. A short, friendly list of what's allowed in rooms, predictions
 * and coin designs (PROJECT-PROTECTION.md sections 7 and 12).
 */
export function RulesPage() {
  return (
    <LegalPage label="Legal" heading="Community Rules">
      <p>Oinkcast is for fun with friends. Keep it kind, keep it fair, and keep it free.</p>

      <LegalSection heading="Do">
        <LegalList
          items={[
            "Ask fun questions about games, shows, sports, the weather or your group's plans.",
            "Write clear result rules, so everyone knows what counts as the correct answer.",
            "Pick results honestly as an owner or mod, and cancel when it's unclear.",
            "Report coin designs that break these rules.",
          ]}
        />
      </LegalSection>

      <LegalSection heading="Don't">
        <LegalList
          items={[
            "Use Oinkcast to settle real-money deals, or offer prizes for predictions.",
            "Sell or buy coins, accounts, rooms or anything else for money.",
            "Make predictions about hurting people, crime, or private people (like a classmate).",
            "Post hate, harassment, sexual content, or anything not right for everyone who plays.",
            "Draw inappropriate coin designs.",
          ]}
        />
      </LegalSection>

      <LegalSection heading="What happens if someone breaks them">
        <p>
          Oinkcast Admins can remove predictions, delete rooms, reject coin designs, reset usernames, and ban
          or delete accounts.
        </p>
        <p>
          Usernames, the text in public rooms and every coin design are also checked automatically. Text that
          breaks these rules is refused, and a coin design that might break them waits for an admin.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

import { LegalList, LegalPage, LegalSection } from "./LegalPage";

/**
 * /rules: the Community Rules. A short, friendly list of what's allowed in rooms, predictions,
 * coin designs and pixel frames (PROJECT-PROTECTION.md sections 7 and 12).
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
            "Report coin designs and pixel frames that break these rules.",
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
            "Draw inappropriate coin designs or pixel frames.",
          ]}
        />
      </LegalSection>

      <LegalSection heading="What happens if someone breaks them">
        <p>
          Oinkcast Admins can remove predictions, delete rooms, reject coin designs and pixel frames, reset
          usernames, and ban or delete accounts. After a rejection, your next designs wait for an admin.
        </p>
        <p>
          Usernames, the text in public rooms, every coin design and every pixel frame are also checked
          automatically. Text that breaks these rules is refused, and a design that might break them waits for
          an admin.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

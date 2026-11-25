import { useSiteConfig } from "../../hooks/useSiteConfig";
import { COINS_DISCLAIMER } from "./coinsDisclaimer";
import { LegalList, LegalPage, LegalSection } from "./LegalPage";

// The worked example of a reward (FRONTEND.md section 21). Numbers that divide evenly, so the
// example needs no talk about rounding.
const EXAMPLE_YOUR_COINS = 100;
const EXAMPLE_CORRECT_ANSWER_TOTAL = 400;
const EXAMPLE_OTHER_ANSWER_TOTAL = 200;
// Same order as the server: multiply before dividing (BACKEND.md section 3, "Reward formula").
const EXAMPLE_SHARE = (EXAMPLE_YOUR_COINS * EXAMPLE_OTHER_ANSWER_TOTAL) / EXAMPLE_CORRECT_ANSWER_TOTAL;
const EXAMPLE_REWARD = EXAMPLE_YOUR_COINS + EXAMPLE_SHARE;

/**
 * /help: how the daily gift works, how rewards are calculated (with a small example), that owners
 * and mods decide results, and that coins have no real-world value (PROJECT-PROTECTION.md section 6).
 */
export function HelpPage() {
  const siteConfig = useSiteConfig();

  if (!siteConfig.data) {
    return null;
  }
  const { limits } = siteConfig.data;

  return (
    <LegalPage label="Help" heading="How Oinkcast works">
      <p>Make rooms with friends, ask fun questions, and guess what happens next with free pixel coins.</p>

      <LegalSection heading="Getting coins">
        <LegalList
          items={[
            `You get ${limits.welcome_coins} welcome coins when you finish the welcome step.`,
            `Open the daily gift box for ${limits.daily_gift_coins} more coins. It fills up again 24 hours after you open it.`,
            "Coins you put in come back as rewards when you pick the correct answer.",
          ]}
        />
      </LegalSection>

      <LegalSection heading="Making a pick">
        <p>
          Pick one answer and put coins on it before the timer ends. You can add more coins to the same answer
          later, up to {limits.max_coins_per_pick.toLocaleString("en")} coins in total per prediction. New
          accounts can put in up to {limits.new_account_max_coins_per_pick} coins for their first{" "}
          {limits.new_account_days} days.
        </p>
      </LegalSection>

      <LegalSection heading="How rewards work">
        <p>
          Everyone who picked the correct answer shares the coins put on the other answers, in proportion to
          the coins they put in. They also get their own coins back. Everyone else loses the coins they put
          in.
        </p>
        <div className="space-y-2 rounded-xl bg-surface p-4 text-ink">
          <p className="mono-label text-ink-faint">Example</p>
          <p>
            The correct answer has {EXAMPLE_CORRECT_ANSWER_TOTAL} coins on it, and {EXAMPLE_YOUR_COINS} of
            them are yours. The other answers have {EXAMPLE_OTHER_ANSWER_TOTAL} coins on them.
          </p>
          <p>
            Your share of the other coins: {EXAMPLE_YOUR_COINS} × {EXAMPLE_OTHER_ANSWER_TOTAL} ÷{" "}
            {EXAMPLE_CORRECT_ANSWER_TOTAL} = {EXAMPLE_SHARE}.
          </p>
          <p>
            Your reward: your {EXAMPLE_YOUR_COINS} coins back plus {EXAMPLE_SHARE} ={" "}
            <span className="font-pixel">{EXAMPLE_REWARD}</span> coins.
          </p>
        </div>
        <LegalList
          items={[
            "If nobody picked the correct answer, or only one answer had picks, everyone gets their coins back.",
            "If a prediction is cancelled, everyone gets their coins back.",
            "If nobody picks a result in time after a prediction locks, it's cancelled and everyone gets their coins back.",
          ]}
        />
      </LegalSection>

      <LegalSection heading="Who decides the results">
        <p>
          The room's owner and mods post predictions and pick the correct answers, not Oinkcast. Good result
          rules (like "counts as rain if it rains for 10 minutes or more") help everyone agree.
        </p>
        <p>
          Minigames decide their own result. The owner or a mod starts one, and when picks close, the game is
          played. In the pig race, the first pig over the finish line is the correct answer. In the pig
          splash, it's the first pig to overflow its glass of water. Nobody can change the result, and the
          coins work the same as any prediction.
        </p>
      </LegalSection>

      <LegalSection heading="Coins have no real-world value">
        <p>{COINS_DISCLAIMER}</p>
      </LegalSection>
    </LegalPage>
  );
}

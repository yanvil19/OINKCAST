# Oinkcast: PROJECT PROTECTION 🐷🛡️

How to keep Oinkcast a **free, friendly prediction game**, and never something that looks or works like gambling. This file also covers protecting the Oinkcast name, brand and code.

**Version labels**
- 🟢 **V1**: part of version 1 (first launch)
- 🔵 **V2**: part of version 2
- ⚪ **Later**: after version 2

> ⚠️ This file is a practical guide, not legal advice. Laws differ by country and change over time. Before a public launch, and before adding paid features (🔵 V2), have a Philippine lawyer review the Terms of Service, Privacy Policy and this setup.

---

## 1. Why This Matters

Oinkcast lets people put coins on predictions. If it ever crosses into gambling, it could face:
- Legal problems (in the Philippines, real-money gaming is regulated by PAGCOR and needs a license)
- Being blocked by **payment providers** (PayMongo and others restrict gambling businesses)
- Being blocked by **ad platforms** (Meta, TikTok, Google) and, later, **app stores**
- Losing the trust of parents, schools, streamers and communities

**The goal:** Oinkcast is a **game of predictions with free points**, like Twitch channel points. Nothing in it has real-world value.

## 2. The Core Principle 🟢 V1

Gambling is usually defined by **three things together**:

| Element | Meaning | How Oinkcast avoids it |
|---|---|---|
| **Payment to play** | Paying money (or something of value) to take part | Coins are **free** (daily gift). They can **never be bought**. |
| **Chance** | An uncertain outcome | Predictions are uncertain by nature. This one stays, which is why the other two must never appear. |
| **Prize of value** | Winning money or valuable things | Coins have **no cash value**, can't be cashed out, sold, traded or exchanged for prizes. |

**As long as coins are free and worthless outside Oinkcast, the game stays a game.** Every rule below protects those two facts.

## 3. Words We Use 🟢 V1

Oinkcast uses **prediction words**, never gambling words. This applies to the UI, code, database names, docs, marketing and support messages.

| ❌ Never use | ✅ Use instead |
|---|---|
| Bet, betting, wager, stake | **Pick**, **make a pick**, **predict**, **put coins on** |
| Bettor, gambler, punter | **Predictor**, **member**, **player** |
| Payout, winnings, jackpot | **Reward**, **coins earned** |
| Pot | **Coin pool** |
| Odds | **Totals**, **ratio**, **split** |
| Winner, loser | **Called it!**, **Not this time**, "people who picked the correct answer" |
| Winning bet / winning outcome | **Correct answer** |
| House, casino, bookie, sportsbook | (don't use at all) |
| Cash, money, cash out, withdraw | (never connected to coins) |
| "Win big", "double your money", "all in" | **"Make your call!"**, **"What do you think will happen?"** |

**In code and the database:** `Pick` (not `Bet`), `reward` (not `payout`), `coin_pool` (not `pot`), `correct_answer` (not `winning_answer`). See CODING-RULES.md.

## 4. Coin Rules (never break these) 🟢 V1

1. **Coins are free.** They only come from the one-time welcome coins, the daily gift, rewards and refunds inside predictions, logged admin fixes of mistakes, and future free rewards like referrals.
2. **Coins can never be bought** with real money, directly or indirectly.
3. **Coins can never be cashed out**, withdrawn, or exchanged for money, gift cards, load, vouchers or physical items.
4. **Coins can't be sent, gifted or traded** between users. (This also stops coin farming, see SECURITY.md.)
5. **No real-world prizes** for predictions or leaderboards, from Oinkcast or from room owners through Oinkcast.
6. **Coins have no value outside Oinkcast** and can be adjusted or reset by Oinkcast (stated in the Terms).
7. **Real-money payments never touch coins.** Paid room tiers (🔵 V2) only buy room space. Payment tables are separate from coin tables.
8. **No paid boosts:** money can never give extra coins, bigger rewards, better ratios, or advantages in predictions.
9. **Admin coin adjustments only fix mistakes.** Oinkcast Admins never give coins as prizes, rewards, favors or in exchange for anything. Every adjustment is logged with a reason.

### Things to watch for as features grow
| Idea | Safe? | Why |
|---|---|---|
| Daily free gift | ✅ | Free |
| Store items bought with coins (🔵 V2) | ✅ | Cosmetic, coins stay inside the game |
| Paid room tiers (🔵 V2) | ✅ | Pays for room size, not coins or outcomes |
| Real-money cosmetics (⚪ Later) | ⚠️ Careful | Only if they never give coins, rewards or advantages |
| "Buy 1,000 coins for ₱50" | ❌ Never | Makes it gambling (payment to play) |
| Coin gifting or trading | ❌ Never | Creates a market and real value |
| Prizes for top predictors (gift cards, load, merch) | ❌ Never | Prize of value |
| Room owners selling coins or entries | ❌ Never | Forbidden in Terms |
| Loot boxes / mystery boxes bought with real money | ❌ Never | Gambling-like |
| Ads that reward coins | ⚠️ Ask a lawyer first | Could be seen as earning value |

## 5. Design Rules: Keep It Cute, Not Casino 🟢 V1

- **No casino visuals:** no slot machines, chips, dice, playing cards, roulette wheels, flashing "JACKPOT" lights.
- **No pressure tricks:**
  - No "You're on a losing streak, try again!" messages
  - No "near miss" effects ("so close!") to push more picks
  - No countdown tricks to rush people into putting in more coins
  - No notifications that push people to spend coins
- **Show totals calmly.** The reward ratio is information, not a sales pitch.
- **Going broke is gentle:** the piggy is sad, and you wait for tomorrow's gift. There's never a "buy more coins" button.
- **Celebrate predicting, not coins:** "You called it!" instead of "You won 2,000 coins!!!"
- **Make the game about fun with friends:** rooms, coin designs, pixel frames and the piggy come first, coins second.

## 6. Clear Notices on the Site 🟢 V1

Show this (or similar) in the footer, help page, sign-up and Terms:

> **Oinkcast coins are free game points.** They can't be bought, sold, traded or exchanged for money or prizes, and they have no real-world value.

Also show in the help page:
- How the daily gift works
- How rewards are calculated
- That room owners and mods decide results, not Oinkcast

## 7. What Rooms Can't Be Used For 🟢 V1

Put these in the **Terms of Service** and **Community Rules**:

- ❌ Using Oinkcast to track or settle **real-money bets** outside the site (e.g. "loser pays ₱100")
- ❌ Selling coins, accounts, rooms or entries
- ❌ Offering prizes of value tied to predictions or leaderboards
- ❌ Predictions about **harming people**, self-harm, crime, or **private individuals** (e.g. "Will [classmate] get dumped?")
- ❌ Hate, harassment, sexual content, or content unsuitable for the minimum age
- ❌ Inappropriate coin designs or pixel frames

**Enforcement**
- Report button (coin designs and pixel frames in 🟢 V1, predictions and rooms ⚪ Later)
- AI text moderation for public rooms
- Admin can delete predictions or rooms and ban users
- Clear warning message when someone breaks the rules

## 8. Room Owners and Mods Decide Results 🟢 V1

- The Terms say clearly that **room owners and mods resolve predictions**, not Oinkcast.
- Oinkcast isn't responsible for disputes over results. Owners can cancel and refund when a result is unclear.
- Encourage clear **result rules** on each prediction (the AI helper suggests them).
- **Minigames** (MINIGAMES.md) are the exception: the owner or a mod starts the round, and the game the server plays after picks close gives the result. Nobody can change it. Rewards still only come from the coin pool, the same as any prediction, and minigames look cute, never like casino games (section 5).

## 9. Age and Audience 🟢 V1

- Set a **minimum age** in the Terms (decide with your lawyer; many sites use 13+, some require 18+ for anything prediction-based).
  - It's the `minimum_age` system setting, set to **18** until the lawyer review, so nothing in the code changes when it's decided.
- Ask for an age confirmation at sign-up: the **welcome step** asks every new user (email, Google and Discord) to confirm *"I'm at least {minimum_age} years old"*. Only the time of the confirmation is stored, not a date of birth (less personal data to protect).
- Keep the content and design suitable for that age.
- Don't market to children.
- If minors are allowed, be extra careful with data collection and paid features (parents may need to be involved for payments).

## 10. Marketing Rules 🟢 V1

- Describe Oinkcast as: **"a free prediction game for friends and communities"** or **"guess what happens next with your friends"**.
- Never say: bet, gamble, wager, odds, win money, cash prizes, jackpot.
- Always say coins are **free** and have **no real-money value**.
- Don't use casino imagery in ads.
- Check each ad platform's rules before running ads (they may still review "prediction" products carefully).
- Streamer partners must follow the same wording rules.

## 11. Payments Protection 🔵 V2

- Describe the business to PayMongo (and any payment provider) as: **"a social prediction game with free points, and monthly subscriptions for larger community rooms."**
- Payments only buy **room capacity** (and later, cosmetic extras).
- Never accept payments for coins, entries or prizes.
- Keep payment records separate from coin records.
- Check the provider's list of restricted businesses before applying, and ask them if unsure.
- Register the business properly (e.g. DTI or SEC) and handle BIR tax requirements once you earn money.

## 12. Legal Documents 🟢 V1

The final versions are live at `/terms`, `/privacy` and `/rules` (`TERMS_VERSION = "2026-11-25"`). Whenever one changes, bump `TERMS_VERSION` in the backend so everyone accepts the new Terms on their next visit. A lawyer's review is still recommended before a public launch.

| Document | Must include |
|---|---|
| **Terms of Service** | Coins are free with no value, no buying, selling or trading coins, no real-money betting through the site, owners and mods decide results, minimum age, account bans, Oinkcast can change or reset coins |
| **Privacy Policy** | What data is collected, why, how long it's kept, how to delete an account. Follow the Philippines' **Data Privacy Act of 2012** (and check if National Privacy Commission registration applies) |
| **Community Rules** | Short, friendly list of what's allowed in rooms, predictions, coin designs and pixel frames |
| 🔵 V2 **Subscription Terms** | Prices, billing cycle, cancellation, refunds, what happens when payment stops |

## 13. Protecting the Oinkcast Brand 🟢 V1

- **Domain:** secure `oinkcast.com` (and maybe `.gg`, `.ph`) early.
- **Social handles:** reserve "oinkcast" on TikTok, Facebook, Instagram, X, YouTube and Discord.
- **Trademark:** search and consider registering **"Oinkcast"** and the piggy logo with the **IPOPHL** (Intellectual Property Office of the Philippines). ⚪ Later: other countries if it grows.
- **Original art:** create the piggy, gift box and sprites yourself (or with an artist who signs over the rights in writing). Don't copy existing characters.
- **Fonts and assets:** only use fonts and assets with licenses that allow commercial use (e.g. Geist, Geist Mono and Geist Pixel are under the SIL Open Font License). Keep a list of licenses.
- Add a copyright notice in the footer: `© 2026 Oinkcast`.

## 14. Protecting the Code 🟢 V1

- Keep the GitHub repository **private** (unless you choose to open-source it later on purpose).
- No license file = all rights reserved by default. If you ever open-source it, pick a license deliberately.
- Turn on **2FA** for GitHub, Cloudflare, Render, Neon, Brevo, the AI provider and (🔵 V2) PayMongo.
- Never commit secrets (see SECURITY.md).
- If you work with others, have a simple written agreement that the code and art belong to the project.

## 15. Keep Records 🟢 V1

- Keep a simple log of important decisions (this docs folder helps).
- Save versions of the Terms and Privacy Policy with dates.
- Keep moderation records (reports, bans) for a reasonable time.
- 🔵 V2: keep payment and tax records.

## 16. Before Adding Any New Feature 🟢 V1

Ask these questions. If any answer is **yes**, stop and rethink (or ask a lawyer):

- [ ] Can real money turn into coins, or coins into anything of value?
- [ ] Can users give, sell or trade coins or items to each other?
- [ ] Does anyone get a real-world prize because of predictions?
- [ ] Does paying money give an advantage in predictions?
- [ ] Does it use casino imagery or pressure tricks?
- [ ] Does it use gambling words?
- [ ] Could it help people run real-money bets?

---

## Checklist

### 🟢 V1
- [ ] All UI, code and docs use prediction words (section 3)
- [ ] Coins only from the free daily gift, no buying, cashing out or transfers
- [ ] No casino visuals or pressure tricks
- [ ] "Coins are free game points with no real-world value" notice on site
- [x] Terms of Service, Privacy Policy and Community Rules written (lawyer review still recommended)
- [ ] Minimum age decided and asked at sign-up
- [ ] Rules against real-money betting and prizes in Terms
- [ ] Marketing uses approved wording
- [ ] Domain and social handles reserved
- [ ] Trademark search for "Oinkcast"
- [ ] Asset and font licenses listed
- [ ] Private repo, 2FA on all accounts (including Brevo)
- [ ] Admin coin adjustments limited to fixing mistakes, all logged
- [ ] Email templates use prediction words and include the "coins have no value" footer

### 🔵 V2
- [ ] Payments only for room capacity (and cosmetics), never coins
- [ ] Business description approved by PayMongo
- [ ] Business registration and tax setup
- [ ] Subscription Terms written
- [ ] Lawyer review of paid features

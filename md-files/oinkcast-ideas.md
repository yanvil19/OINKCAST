# Oinkcast: Idea Notes 🐷🎁

A cute, fun, **pixel-themed** website where friends and communities use free in-game coins to make predictions, using the same prediction logic as Twitch Predictions, but as its own standalone site.

**Name:** Oinkcast (oink + forecast)

> This file is the original brainstorm. Decisions made since then live in `oinkcast-v1.md`, `oinkcast-v2.md` and the topic docs (BACKEND, DATABASE, ...). Where they differ from this file, those docs win.

---

## 1. Predictions (core predicting logic)

- The **owner or a mod** posts a question with two or more answers.
  - Examples: "Will it rain tomorrow?", "Will I lose this game?"
- **Everyone picks one answer and puts coins on it** before the timer runs out, including the owner and mods.
- When the timer ends, **picks lock**.
- The **owner or a mod picks the result**. AI never decides results.
- **People who picked the correct answer share the whole coin pool** in proportion to how many coins each of them put in.
  - Fewer people on the correct side means a bigger reward for each correct picker.
- Everyone else loses the coins they put in.

## 2. Rooms

- Anyone can **create a room** and become its owner.
- Each account can **own up to 3 rooms** and join as many rooms as they like.
- The owner chooses:
  - **Private**: invite only (invite link or room code)
  - **Public**: anyone can find it and join until it's full
- The owner picks **mods** from the room's members. Mods can create and resolve predictions.

### Room sizes

| Tier | Members | Cost |
|---|---|---|
| Free | 2–30 | Free |
| Paid tier 1 | Up to 100 | Monthly subscription |
| Paid tier 2 | Up to 500 | Monthly subscription |

- **Minimum** is 2 members, and the **maximum** is 500 for now (a bigger tier can be added later).
- **Only the owner pays.** Members always join for free.
- **If the owner stops paying,** nobody gets kicked. The room stops accepting new members until it's back under 30 or the owner pays again.

## 3. Piggy Bank 🐷

- Every user has **one piggy bank** that stores their coins.
- The same piggy bank works in **every room**.
- It always looks the same (no customization).

## 4. Coins

- Coins come from a **daily gift box** 🎁:
  - Click the gift to get **50 coins**.
  - It refills every day.
- Coins are used for:
  - **Making picks** on predictions
  - Buying items in the **store**
- Coins are **in-game only**. They can **never** be bought with real money, and they never turn back into real money.

## 5. Room Coin Skins (pixel coin designer)

- When creating a room, the owner **designs the room's coin** on a pixel grid.
- The coin is **only a skin**: 1 coin = 1 coin everywhere. Inside a room, picks, coin pools, and rewards show that room's coin design.
- The **default template is a 6×6 square grid**, so owners can draw any shape (round, heart, star, and so on).
- **Freedom to design**, with a few free starter templates for people who don't want to draw.
- **Redesigning** the coin later **costs coins**.
- Members can **report** inappropriate coin designs, and the site admin reviews them.

## 6. Store

- Sells **bigger grid sizes** (for example 8×8, 12×12, 16×16) and **new color palettes**.
- Paid with **in-game coins**.
- **Anyone can buy**, not only room owners.
- Purchases are **account-wide** and work for any room you own.

## 7. Earning Money 💰

- **Monthly subscriptions** for rooms with more than 30 members (see room tiers above).
- Maybe later: optional **cosmetic extras** for real money (special palettes, bigger grids, supporter badge). These are cosmetic only and never give coins.
- Rule: **real money never buys coins**, so the site stays a game and not gambling.

## 8. Pixel Theme 🎨

- **Cute pixel style, not dark arcade:** soft pastels (pink, cream, mint, sky blue).
- **Pixel fonts** for headings (e.g. *Pixelify Sans* or *Silkscreen*), with a readable font for longer text.
- **Pixel piggy mascot** that bounces when collecting coins, cheers on wins, and looks sad when broke.
- **Gift box sprite** that wiggles when ready and pops open with coins bouncing out.
- **Chunky pixel prediction bars** that fill up live as people pick.
- **Thick pixel borders** on buttons and boxes, like a retro game menu.
- **Win moment:** pixel confetti and coins raining down in the room's custom coin design.
- **8-bit sounds** for collecting, predicting and winning, with a mute button (later version).

## 9. AI Features 🤖

| Feature | What it does | Version |
|---|---|---|
| Coin design checker | AI vision checks new coin designs and flags inappropriate ones for admin review | 1 |
| Text moderation | Checks room names, questions and answers in public rooms | 1 |
| Prediction helper | Turns a rough idea into a clean question, answers, and clear result rules (e.g. "counts as rain if it rains 10+ minutes") | 1 |
| AI coin starter | "Describe your coin" → AI makes a pixel design you can edit. Costs coins | 2 |
| Piggy commentary | Short, fun mascot lines on wins, losses, upsets, going broke | 2 |
| Room recaps | Weekly summary: top predictor, biggest upset, most popular prediction | Later |

**AI rules**
- AI **never decides** prediction results. Owners and mods do.
- All AI calls go through the **backend server**, never the browser (keeps the API key secret).
- AI returns **structured JSON** (e.g. a list of pixel colors, or `{question, answers, rules}`).
- **Per-user daily limits** or coin costs, so nobody runs up the AI bill.
- Flagged coins go to the **Django admin** for review.

## 10. Oinkcast Admin 🛠️

A site-wide role for running Oinkcast itself (you and trusted helpers), separate from room owners and mods.

### Who's who
| Role | Scope | Can do |
|---|---|---|
| **Member** | One room | Make picks |
| **Mod** | One room | Create, resolve and cancel predictions |
| **Owner** | One room | Everything mods can, plus room settings, mods and coin design |
| **Oinkcast Admin** | Whole site | User management, metrics, system settings, moderation |
| **Super Admin** | Whole site | Everything admins can, plus adding or removing admins (you) |

### Features
- **User management:** search users, view profiles, ban and unban, fix coin mistakes (logged), resend verification, send password reset, delete accounts.
- **Metrics:** users, sign-ups, active users, rooms, predictions, picks, coins in circulation, pending reports, AI usage, emails sent today.
- **System settings:** daily gift amount, coins per pick limits, new-account limits, room limits, AI limits, registration on or off, maintenance mode.
- **Moderation:** reports, coin designs waiting for review, delete rooms or predictions, cancel and refund predictions.
- Every admin action is saved in an **audit log**.

## 11. Emails (Brevo) ✉️

- **Brevo** sends Oinkcast's emails. The free plan allows **300 emails per day**.
- Emails sent:
  - **Registration:** verify your email
  - **Forgot password:** reset link
  - **Change password:** "your password was changed" notice
  - **Change email:** verify the new email, and notify the old email
- Sent from `no-reply@oinkcast.com`, in the cute Oinkcast style.
- Google and Discord users don't need password emails.

## 12. Tech Stack 🛠️

### Frontend

| Part | Pick | What it does |
|---|---|---|
| Framework | **React + Vite** | Everything people see: piggy bank, rooms, pixel editor, prediction bars |
| Styling | **Tailwind CSS** | Cute pastel pixel look |
| Pixel coin editor | Canvas or grid in React | Draws 6×6 (and bigger) coin designs |
| Live updates | WebSocket connection to the backend | Coin pools, totals, locks and results update live |

### Backend

| Part | Pick | What it does |
|---|---|---|
| Framework | **Django** (Python) | Core logic, security, database models |
| API for React | **Django Ninja** | FastAPI-style endpoints with automatic docs and Pydantic validation |
| Database | **PostgreSQL** | Users, rooms, predictions, picks, coins |
| Login | **django-allauth (headless mode)** | Google, Discord and email login for a React frontend |
| Emails | **Brevo** via **django-anymail** | Verification, password reset, password changed, email change (300 free emails/day) |
| Live totals | **Django Channels + Redis** | WebSockets that push live updates to everyone in a room |
| Background jobs (version 2) | **Celery + Redis** | Slower AI tasks, scheduled jobs, recaps |
| Admin | **Oinkcast Admin dashboard** (React) + **Django Admin** (Super Admin backup) | User management, metrics, system settings, moderation |
| AI | **Claude or OpenAI Python SDK** | Moderation, prediction helper, coin starter, piggy lines |
| Server | **Uvicorn** (ASGI) | Runs both the API and WebSockets |
| Payments (version 2) | **PayMongo** | GCash, Maya and cards for monthly room tiers |

### Coin safety
- Predicting, collecting the daily gift, rewards and refunds each run in **one database transaction** (`transaction.atomic()` + `select_for_update()`), so coins can never be duplicated or lost.
- The server rejects picks after the lock time, whatever the browser's clock says.

### Hosting
- **Frontend:** Cloudflare Pages (free)
- **Backend:** Render free web service + Render free Key Value (Redis), upgraded to paid always-on hosting (Render or Railway) in version 2
- **Database:** Neon free Postgres
- **Emails:** Brevo free (300 emails/day)
- Full details in HOSTING.md.

### Why Django (not FastAPI)
- Built-in **admin panel** and **login** save a lot of work for moderation.
- Simple, safe coin transactions.
- Django Ninja gives the FastAPI feel for the API part.
- Can power a mobile app later through the same API.

## 13. Version 1 Plan 🚀

**Included**
- Login (Google, Discord, email)
- Piggy bank and daily 50-coin gift
- Rooms: create (max 3 owned), private invite code or public, up to 30 members (free tier only)
- Mods
- Predictions: create, pick, lock, resolve, cancel and refund, live totals
- 6×6 coin designer with the default palette and starter templates
- Reporting coin designs
- Emails with Brevo: verify email, forgot password, password changed, change email
- Oinkcast Admin dashboard: user management, metrics, system settings
- AI: coin design checker, text moderation, prediction helper
- Pixel theme with the Oinkcast piggy

**Later (version 2+)**
- Store (bigger grids and palettes)
- Coin redesign cost
- Paid room tiers with PayMongo
- AI coin starter and piggy commentary
- 8-bit sounds
- Room recaps
- Optional real-money cosmetic extras

## 14. Getting People to Find Oinkcast 📣

**Paid ads**
- Facebook and Instagram (Meta) ads, which are very popular in the Philippines
- TikTok ads with short clips of the piggy, gift box and coin rain
- Google, YouTube and Reddit ads
- Sponsoring or partnering with small streamers (best fit)

**Free ways**
- Oinkcast's own TikTok, Instagram and Facebook page
- Inviting small streamers and Discord communities to try it
- **Referral rewards:** invite a friend, both get bonus coins
- **Shareable result images** after a prediction ends
- Weekly "best room coin" feature
- Gaming and streaming groups on Reddit and Facebook (following their rules)
- Launch sites like Product Hunt
- A simple landing page and blog for search engines

**Ad wording rule:** avoid "bet," "gamble" or "win money" in ads. Use "predict," "guess," "coins" and "game," and say clearly it's **free with no real money**.

---

## Open Questions

- [ ] Starting coins for new users (welcome gift?)
- [ ] Gift refill timing: midnight, or 24 hours after last opened?
- [ ] Minimum and maximum coins per pick
- [ ] Price to redesign a room coin
- [ ] How cancel and refund works when a result is unclear (e.g. "it only drizzled")
- [ ] Prediction timer: does the owner or mod set it each time? How long can it stay open?
- [ ] Monthly prices for the paid room tiers
- [ ] Store prices for grid sizes and palettes
- [ ] What happens when a room is full (waitlist, or just "Room is full 🥺")?
- [ ] Can owners kick or ban members?
- [ ] Are public room coin designs reviewed before they appear?
- [ ] Anti-cheat: limits for new accounts, max coins per pick, preventing fake accounts from farming coins
- [ ] AI provider: Claude or OpenAI
- [ ] Who besides you will be an Oinkcast Admin
- [ ] Check that the oinkcast domain and social handles are available

# Oinkcast: Version 1 🐷

The first launch of Oinkcast: a free, cute, pixel-themed website where friends use free in-game coins to make predictions.

**Goal:** get the core prediction game working well, with no paid features, so it can launch on free or cheap hosting.

---

## 1. Accounts and Login

- Sign up and log in with **Google, Discord or email**.
- Each user gets a **piggy bank** 🐷 when they sign up.
- **Email sign-up** asks for the email, a **username**, a password and an optional **country**. The country is only used to light up the player's country on the landing page's world map, nowhere else.
- Email accounts can **change their password**, **reset a forgotten password** and **change their email**.
- **Welcome step** (everyone, right after the first login, including Google and Discord):
  - pick a **username** and the optional **country** (Google and Discord accounts; email accounts picked theirs at sign-up)
  - confirm they're at least the **minimum age** (system setting, **18** until a lawyer reviews it)
  - accept the **Terms** and **Community Rules**
  - Nothing else works until this is done. Only timestamps are saved, never a date of birth.
- **Usernames** can be changed once every **30 days**. They're checked by AI text moderation because everyone in a room sees them.
- **Delete my account:** anyone can delete their own account from account settings (details in BACKEND.md section 5, "Accounts").
- If a Google or Discord login uses an email that already has an Oinkcast account, it's connected only when **both** emails are verified. Otherwise the person is asked to log in with their email and password.

## 2. Piggy Bank and Coins

- **One piggy bank per user**, used in every room.
- The piggy bank always looks the same.
- **Welcome coins:** **100 coins** when the welcome step is finished (system setting, given once).
- **Daily gift box** 🎁:
  - Click it to get **50 coins** (amount set in system settings).
  - It refills **24 hours after it was last opened**, with a countdown until the next gift.
- In version 1, coins are used **only for predicting**.
- Coins are **in-game only** and can never be bought with or turned into real money.

## 3. Rooms

- Anyone can **create a room** and become its owner.
- Each account can **own up to 3 rooms** and join as many as they like.
- **Private** rooms: join with an invite link or room code.
- **Public** rooms: anyone can find and join until it's full.
- **Room size:** 2 to **30 members** (free tier only in version 1).
- The owner picks **mods** from the room's members.
- Invite codes look like `BUNNY-7KQ2MX` (hard to guess). The owner can **make a new code**, and the old one stops working.
- **Full room:** shows "Room is full." (no waitlist).
- **Owners can't leave their own room.** They can **delete** it instead, which cancels and refunds every open prediction in it. (Handing a room to someone else comes later.)

## 4. Predictions

- The **owner or a mod** posts a question with 2 to 10 answers and sets a timer (**30 seconds to 7 days**, system settings).
- **Everyone picks one answer and puts coins on it**, including the owner and mods.
- **Coins per pick:** 1 to **1,000** coins **in total per prediction** (adding more coins to your pick counts toward the same limit). Accounts younger than **3 days** can put in up to **50**. All three numbers are system settings.
- **Live totals and coin pool** update for everyone in the room (WebSockets).
- When the timer ends, **picks lock**. The owner or a mod can also **lock now** before the timer ends.
- The **owner or a mod picks the result**. Picking the result before the timer ends locks the prediction first.
- **People who picked the correct answer share the coin pool** in proportion to the coins they put in. Everyone else loses what they put in.
- If **nobody picked the correct answer**, or **only one answer has picks**, everyone gets their coins back.
- **Cancel and refund:** the owner or a mod can cancel a prediction, and everyone gets their coins back.
- **Forgotten predictions:** a prediction that still has no result **7 days after it locked** is cancelled and refunded automatically (system setting).
- **Minigames (pig race, pig splash):** the owner or a mod can start a **minigame** in the room instead of writing a question. 2 to 6 pigs with their own genes become the answers, players pick a pig with coins like any prediction, and when picks close the server plays the game. **Pig race:** the first pig over the finish line is the correct answer. **Pig splash:** pigs in floaties drop into glasses of water at the same time, and the first pig to overflow its glass is the correct answer. Rewards come from the coin pool as usual. Nobody can change the result. See MINIGAMES.md.

## 5. Pixel Designer: Room Coins and Profile Frames

- When creating a room, the owner draws the room's coin on an **8×8 square pixel frame** with the **default palette**.
- **Every player can draw their own pixel frame** on their profile, 8×8 with the same palette: their own little picture, next to their name in every room. Without one they have the default piggy.
- A few **free starter templates** (e.g. heart, star, cat face, piggy) for people who don't want to draw.
- The coin is **only a skin**: 1 coin = 1 coin everywhere. The frame is only a picture.
- In version 1, editing the coin and the frame is **free**.
- Coins drawn at 6×6, before frames were 8×8, stay as they are until their owner edits them.

## 6. Safety and Moderation

- Members can **report** inappropriate coin designs and profile frames.
- Oinkcast Admins review reports in the **Oinkcast Admin dashboard**.
- **AI design checker:** checks new coins and frames and flags inappropriate ones for review. Until a design is approved, everyone keeps seeing the last approved one (or the default one).
- Once an admin rejects a design, that room's later coins, or that player's later frames, always wait for an admin.
- **AI text moderation:** checks usernames, and room names, prediction questions, answers and result rules in public rooms.
  - Flagged text is refused with a friendly "try rewording it" message.
  - If the AI is off or not answering, the text is saved and added to the admin review queue instead.

## 7. AI Prediction Helper

- The owner or a mod types a rough idea, and AI suggests:
  - a clean question
  - answer options
  - clear result rules (e.g. "counts as rain if it rains for 10+ minutes")
- **Per-user daily limit** on AI uses.
- AI **never decides** results. Owners and mods do.

## 8. Look and Feel

- Clean monochrome style (black, white and grays) with Geist fonts, in **light and dark themes** (follows the device, with a toggle). See STYLES.md.
- **Pastel colors for the game itself:** prediction answers, coin designs and profile frames.
- Geist Pixel for the logo, headings and coin numbers.
- **Pixel piggy mascot** that bounces, cheers and looks sad.
- **Gift box sprite** that wiggles when ready and pops open.
- **Prediction bars** in each answer's pastel color.
- No emojis and no em dashes in any text players see.
- **Win moment:** pixel confetti and coins raining down in the room's coin design.

## 9. Emails (Brevo) ✉️

- **Brevo** free plan: up to **300 emails per day**.
- Emails in version 1:
  - **Registration:** "Verify your email" link
  - **Forgot password:** reset link (expires)
  - **Change password:** "Your password was changed" notice
  - **Change email:** verification link to the new email, notice to the old email
- Sent from `no-reply@oinkcast.com` with the Oinkcast pixel style.
- Google and Discord logins don't need these emails.
- Admin metrics show **emails sent today out of 300**.

## 10. Oinkcast Admin 🛠️

A site-wide admin role (separate from room owners and mods), with its own dashboard.

- **User management:**
  - Search users by username or email
  - View a user: balance, coin history, rooms, reports, login method, email verified, join date, last active
  - Ban and unban (with a reason)
  - Fix coin mistakes with a logged adjustment (reason required)
  - Resend verification email, send password reset email
  - Reset an offensive username (the user picks a new one)
  - Delete an account (same as the user deleting it: personal data removed)
- **Metrics:**
  - Total users, new sign-ups (today, 7 days), active users (today, 7 days)
  - Rooms (public and private), predictions and picks today
  - Coins in circulation, coins given by gifts today
  - Pending reports, coins and frames waiting for review
  - AI uses today, emails sent today (out of 300)
- **System settings** (only the Super Admin changes them, other admins can view them):
  - Daily gift amount, welcome coins
  - Max coins per pick, new-account limits
  - Max owned rooms, free room member limit
  - Prediction timer limits, days before forgotten predictions are refunded
  - AI daily limits, AI features on or off
  - Minimum age, registration open or closed, maintenance mode
- **Moderation:** reports, coin and frame review, text waiting for review (when the AI was unavailable), delete rooms, remove predictions, cancel and refund predictions.
- **Audit log** of every admin action.
- **Super Admin** (you) is the only one who can add or remove Oinkcast Admins and change the system settings.
- **Django Admin** stays available to the Super Admin as a backup for deep data fixes.

## 11. Tech Stack for Version 1

| Part | Pick |
|---|---|
| Frontend | **React + Vite + Tailwind CSS** |
| Backend | **Django + Django Ninja** |
| Database | **PostgreSQL** |
| Login | **django-allauth (headless mode)** |
| Emails | **Brevo** via **django-anymail** |
| Live totals | **Django Channels + Redis** (WebSockets) |
| Cache and rate limits | **Redis** (the same Render Key Value) through Django's cache |
| Background jobs | None in V1 (AI checks run in the request, forgotten predictions are refunded when someone opens them, plus a manual command). Celery comes in V2. |
| Admin | **Oinkcast Admin dashboard** (React) + **Django Admin** (Super Admin backup) |
| AI | **Gemini** (Google AI Studio free tier, google-genai Python SDK), called only from the server |
| Server | **Uvicorn** (ASGI) |
| Frontend hosting | **Cloudflare Pages** (free) |
| Backend hosting | **Render** free web service + free Key Value |
| Database hosting | **Neon** free |

**Coin safety:** predicting, collecting the gift, rewards and refunds each run in one database transaction (`transaction.atomic()` + `select_for_update()`). A pick locks the prediction row before the piggy bank, so it can't slip in while a prediction is being resolved or cancelled. The server rejects picks after the lock time.

## 12. Legal and Help Pages

- **Terms of Service** (`/terms`), **Privacy Policy** (`/privacy`), **Community Rules** (`/rules`) and **Help** (`/help`).
- The first three are the final versions. When one changes, `TERMS_VERSION` goes up so players accept them again (see PROJECT-PROTECTION.md section 12).
- Help explains the daily gift, how rewards are calculated, and that owners and mods decide results.
- Every page has a footer: *"Oinkcast coins are free game points. They can't be bought, sold, traded or exchanged for money or prizes, and they have no real-world value."* plus links to these pages and `© 2026 Oinkcast`.

## 13. Not in Version 1

- Store, bigger frames (9×9, 10×10 and more) and new palettes
- Coin redesign cost
- Paid room tiers (rooms over 30 members) and payments
- AI coin starter and piggy commentary
- 8-bit sounds
- Owners kicking or banning members, handing a room to someone else
- Two-factor login for regular users (admins have it in V1)

See `oinkcast-v2.md`.

---

## Decisions Made

- [x] Starting coins: **100 welcome coins**, given once after the welcome step
- [x] Gift refill timing: **24 hours after the gift was last opened**
- [x] Coins per pick: **1 to 1,000 in total per prediction**
- [x] Prediction timer: **30 seconds to 7 days**
- [x] Full room: "Room is full.", no waitlist
- [x] Public room coin designs appear right away unless the AI checker flags them (or can't check them)
- [x] Anti-cheat for new accounts: up to **50 coins per prediction** for the first **3 days**
- [x] AI provider: **Gemini** on Google AI Studio's free tier. The free models are tried in order (`AI_MODELS`), and a model at its limit or down hands over to the next. Only `backend/apps/ai/client.py` talks to the provider, so switching later touches one file.
- [x] Default values for each system setting: see DATABASE.md section 10
- [x] "Today" means a day in **Asia/Manila** time (AI daily limits, metrics)
- [x] Forgotten predictions: refunded **7 days** after they lock
- [x] Profile frames (added 2026-11-25): every player draws their own 8×8 pixel frame, checked and reviewed exactly like room coins. Coins are 8×8 too now. Bigger frames and more palettes come with the store; the code already takes any size from 6 to 16 and any palette.
- [x] Minigames (added 2026-11-23): **inside rooms**, as predictions whose result comes from the game. The pig race is the first, the pig splash the second (added 2026-11-24). Coins only move through the normal coin pool. A site-wide minigame is for later.

## Still Open

- [ ] Minimum age (set to **18** until a lawyer reviews it, changeable in system settings)
- [ ] Can owners kick or ban members? (not in V1)
- [ ] Who besides you will be an Oinkcast Admin
- [ ] Domain and social handles for Oinkcast
- [ ] Lawyer review of the Terms, Privacy Policy and Community Rules (recommended before a public launch)

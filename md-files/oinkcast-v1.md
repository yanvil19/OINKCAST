# Oinkcast: Version 1 🐷

The first launch of Oinkcast: a free, cute, pixel-themed website where friends use free in-game coins to make predictions.

**Goal:** get the core prediction game working well, with no paid features, so it can launch on free or cheap hosting.

---

## 1. Accounts and Login

- Sign up and log in with **Google, Discord or email**.
- Each user gets a **piggy bank** 🐷 when they sign up.
- Email accounts can **change their password**, **reset a forgotten password** and **change their email**.

## 2. Piggy Bank and Coins

- **One piggy bank per user**, used in every room.
- The piggy bank always looks the same.
- **Daily gift box** 🎁:
  - Click it to get **50 coins** (amount set in system settings).
  - It refills every day, with a countdown until the next gift.
- In version 1, coins are used **only for predicting**.
- Coins are **in-game only** and can never be bought with or turned into real money.

## 3. Rooms

- Anyone can **create a room** and become its owner.
- Each account can **own up to 3 rooms** and join as many as they like.
- **Private** rooms: join with an invite link or room code.
- **Public** rooms: anyone can find and join until it's full.
- **Room size:** 2 to **30 members** (free tier only in version 1).
- The owner picks **mods** from the room's members.

## 4. Predictions

- The **owner or a mod** posts a question with two or more answers and sets a timer.
- **Everyone picks one answer and puts coins on it**, including the owner and mods.
- **Live totals and coin pool** update for everyone in the room (WebSockets).
- When the timer ends, **picks lock**.
- The **owner or a mod picks the result**.
- **People who picked the correct answer share the coin pool** in proportion to the coins they put in. Everyone else loses what they put in.
- **Cancel and refund:** the owner or a mod can cancel a prediction, and everyone gets their coins back.

## 5. Room Coin Designer

- When creating a room, the owner draws the room's coin on a **6×6 square pixel grid** with the **default palette**.
- A few **free starter templates** (e.g. heart, star, cat face) for people who don't want to draw.
- The coin is **only a skin**: 1 coin = 1 coin everywhere.
- In version 1, the owner can edit the coin **for free**.

## 6. Safety and Moderation

- Members can **report** inappropriate coin designs.
- The site admin reviews reports in the **Django admin**.
- **AI coin design checker:** checks new coin designs and flags inappropriate ones for review.
- **AI text moderation:** checks room names, prediction questions and answers in public rooms.

## 7. AI Prediction Helper

- The owner or a mod types a rough idea, and AI suggests:
  - a clean question
  - answer options
  - clear result rules (e.g. "counts as rain if it rains for 10+ minutes")
- **Per-user daily limit** on AI uses.
- AI **never decides** results. Owners and mods do.

## 8. Pixel Theme

- Cute pastel pixel style (pink, cream, mint, sky blue).
- Pixel fonts for headings, readable font for longer text.
- **Pixel piggy mascot** that bounces, cheers and looks sad.
- **Gift box sprite** that wiggles when ready and pops open.
- **Chunky pixel prediction bars**.
- Thick pixel borders on buttons and boxes.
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
  - Delete an account
- **Metrics:**
  - Total users, new sign-ups (today, 7 days), active users (today, 7 days)
  - Rooms (public and private), predictions and picks today
  - Coins in circulation, coins given by gifts today
  - Pending reports, coin designs waiting for review
  - AI uses today, emails sent today (out of 300)
- **System settings:**
  - Daily gift amount, welcome coins
  - Max coins per pick, new-account limits
  - Max owned rooms, free room member limit
  - AI daily limits, AI features on or off
  - Registration open or closed, maintenance mode
- **Moderation:** reports, coin review, delete rooms or predictions, cancel and refund predictions.
- **Audit log** of every admin action.
- **Super Admin** (you) is the only one who can add or remove Oinkcast Admins.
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
| Background jobs | None in V1 (AI checks run in the request). Celery comes in V2. |
| Admin | **Oinkcast Admin dashboard** (React) + **Django Admin** (Super Admin backup) |
| AI | **Claude or OpenAI Python SDK**, called only from the server |
| Server | **Uvicorn** (ASGI) |
| Frontend hosting | **Cloudflare Pages** (free) |
| Backend hosting | **Render** free web service + free Key Value |
| Database hosting | **Neon** free |

**Coin safety:** predicting, collecting the gift, rewards and refunds each run in one database transaction (`transaction.atomic()` + `select_for_update()`). The server rejects picks after the lock time.

## 12. Not in Version 1

- Store, bigger grids and new palettes
- Coin redesign cost
- Paid room tiers (rooms over 30 members) and payments
- AI coin starter and piggy commentary
- 8-bit sounds

See `oinkcast-v2.md`.

---

## Decide Before Building

- [ ] Starting coins for new users
- [ ] Gift refill timing: midnight, or 24 hours after last opened?
- [ ] Minimum and maximum coins per pick
- [ ] Longest allowed prediction timer
- [ ] What happens when a room is full
- [ ] Can owners kick or ban members?
- [ ] Are public room coin designs reviewed before they appear?
- [ ] Anti-cheat limits for new accounts
- [ ] AI provider: Claude or OpenAI
- [ ] Default values for each system setting
- [ ] Who besides you will be an Oinkcast Admin
- [ ] Domain and social handles for Oinkcast

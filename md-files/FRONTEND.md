# Oinkcast: FRONTEND 🐷🎨

The React app people see and use: piggy bank, rooms, predictions, pixel coin designer.

**Version labels**
- 🟢 **V1**: part of version 1 (first launch)
- 🔵 **V2**: part of version 2
- ⚪ **Later**: after version 2

---

## 1. Tech Stack 🟢 V1

| Part | Pick |
|---|---|
| Framework | **React + Vite** |
| Language | **TypeScript** |
| Styling | **Tailwind CSS** |
| Routing | **React Router** |
| Server data (fetching, caching) | **TanStack Query** (recommended) |
| Live updates | Browser **WebSocket** to Django Channels |
| Pixel coin editor | HTML **canvas** or a grid of buttons |
| Hosting | **Cloudflare Pages** (see HOSTING.md) |

## 2. Folder Structure 🟢 V1

```
frontend/
├── public/
│   └── sprites/            # pixel piggy, gift box, icons
├── src/
│   ├── api/                # functions that call the Django API
│   ├── realtime/           # WebSocket connection + auto-reconnect
│   ├── components/         # shared UI: PixelButton, PixelBox, Modal, Loader
│   ├── features/
│   │   ├── auth/           # login, sign-up, verify email, forgot/reset password
│   │   ├── account/        # change password, change email
│   │   ├── admin/          # Oinkcast Admin dashboard
│   │   ├── piggybank/
│   │   ├── rooms/
│   │   ├── predictions/
│   │   ├── coin-designer/
│   │   ├── reports/
│   │   ├── ai-helper/
│   │   ├── store/          # 🔵 V2
│   │   ├── billing/        # 🔵 V2
│   │   └── sounds/         # 🔵 V2
│   ├── pages/
│   ├── hooks/
│   ├── styles/
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── tailwind.config.js
└── package.json
```

## 3. Pages and Routes

| Route | Page | Version |
|---|---|---|
| `/` | Home: my rooms, piggy bank, gift box | 🟢 V1 |
| `/login` | Login (Google, Discord, email) | 🟢 V1 |
| `/explore` | Browse public rooms | 🟢 V1 |
| `/join/:code` | Join a private room by invite code | 🟢 V1 |
| `/rooms/new` | Create room + design coin | 🟢 V1 |
| `/room/:roomId` | Room: predictions, live totals, members | 🟢 V1 |
| `/room/:roomId/settings` | Room settings, mods, coin design | 🟢 V1 |
| `/profile` | My profile, coin history | 🟢 V1 |
| `/signup` | Sign up with email | 🟢 V1 |
| `/verify-email/:key` | Confirm email from Brevo link | 🟢 V1 |
| `/forgot-password` | Ask for a reset link | 🟢 V1 |
| `/reset-password/:key` | Set a new password from Brevo link | 🟢 V1 |
| `/settings/account` | Change password, change email | 🟢 V1 |
| `/admin` | Oinkcast Admin: overview metrics | 🟢 V1 (admins only) |
| `/admin/users` | User search and list | 🟢 V1 (admins only) |
| `/admin/users/:userId` | User details and actions | 🟢 V1 (admins only) |
| `/admin/moderation` | Reports and coin designs waiting for review | 🟢 V1 (admins only) |
| `/admin/settings` | System settings | 🟢 V1 (admins only) |
| `/admin/audit-log` | Admin action history | 🟢 V1 (admins only) |
| `/admin/admins` | Add or remove admins | 🟢 V1 (Super Admin only) |
| `/admin/metrics` | Charts over time, money and store metrics | 🔵 V2 (admins only) |
| `/admin/store` | Manage store items | 🔵 V2 (admins only) |
| `/store` | Store: grid sizes, palettes | 🔵 V2 |
| `/room/:roomId/upgrade` | Choose paid room tier, pay | 🔵 V2 |

## 4. Pixel Theme 🟢 V1

- Pastel colors: pink, cream, mint, sky blue (set as Tailwind theme colors).
- Pixel font for headings (*Pixelify Sans* or *Silkscreen*), readable font for body text.
- Pixel-art images use `image-rendering: pixelated` so they stay crisp when scaled.
- Thick pixel borders on buttons, cards and modals.
- Shared components: `PixelButton`, `PixelBox`, `PixelModal`, `PixelBar` (prediction bar), `CoinIcon`.
- Pixel piggy mascot states: idle, bounce (collect), cheer (win), sad (broke), sleepy (loading).

## 5. Login 🟢 V1

- Buttons for Google, Discord and email.
- Uses django-allauth headless API with session cookies (`credentials: "include"` on every request).
- Redirect to `/` after login; protected pages redirect to `/login`.

## 6. Account Emails (Brevo) 🟢 V1

The emails are sent by the backend through Brevo. The frontend provides the pages the email links open.

- **Sign up (email):** after signing up, show *"Check your inbox! 📬 We sent a link to verify your email."* with a "Resend email" button (with a cooldown).
- **Verify email page:** reads the key from the link, confirms it, then shows success or "This link expired" with a resend option.
- **Forgot password:** enter email → always show the same message: *"If an account exists for this email, we sent a reset link."* (never say whether the email exists).
- **Reset password page:** new password + confirm, then log in.
- **Account settings:**
  - **Change password:** current password + new password. The user gets a "password changed" email.
  - **Change email:** enter new email → *"Check your new inbox to confirm."* The email only changes after the link is clicked.
  - Google and Discord users see their login provider instead of password options.
- Show a friendly message if emails are temporarily unavailable (e.g. the daily 300 limit is reached): *"Piggy's mailbag is full for today. Try again tomorrow 🥲"*.

## 7. Piggy Bank and Daily Gift 🟢 V1

- Piggy bank shows the coin balance, always the same look.
- Gift box:
  - **Ready:** wiggles, click to open → pops, coins (50 by default, set in system settings) bounce into the piggy.
  - **Not ready:** shows countdown "Next gift in 5h 12m".
- Balance updates right after collecting and after picks or rewards.

## 8. Rooms 🟢 V1

- **Create room:** name, private or public, member limit (2–30 in V1), then design the coin.
- Each account can own up to 3 rooms. Hide or disable "Create room" at 3.
- **Join:** invite link or room code (e.g. `BUNNY-42`), or from Explore for public rooms.
- **Room page:** active predictions, past predictions, member list, room coin shown everywhere.
- **Settings (owner):** pick or remove mods, edit room details, edit coin.
- "Room is full 🥺" message when at the limit.

## 9. Predictions 🟢 V1

- **Create (owner or mod):** question, 2+ answers, timer.
- **Pick:** choose an answer, enter coin amount, confirm.
- **Live totals:** `PixelBar` per answer with total coins, percentage, number of people, and reward ratio.
- **Locked:** picks close when the timer ends. Show "Locked 🔒".
- **Resolve (owner or mod):** pick the correct answer.
- **Cancel (owner or mod):** refunds everyone.
- **Win moment:** pixel confetti and coins raining in the room's coin design.
- Past predictions list with results.

## 10. Coin Designer 🟢 V1

- **6×6 square grid** with the default palette and a transparent "eraser" color.
- Tools: draw, erase, fill, clear, undo.
- Free starter templates (heart, star, cat face) to start from.
- Live preview of the coin at small and large size.
- Saved as a list of colors (one per pixel) sent to the API.
- In V1, editing the coin is free.
- Shows "Pending review" if the AI check flags it.

### Coin Designer Upgrades 🔵 V2

- Bigger grids (8×8, 12×12, 16×16) and extra palettes if owned.
- Redesign costs coins, with a confirm dialog showing the price.

## 11. Reports 🟢 V1

- "Report coin" button on the room page.
- Pick a reason, send, then show a thank-you message.

## 12. AI Prediction Helper 🟢 V1

- "✨ Help me write this" button on the create-prediction form.
- User types a rough idea → AI suggests question, answers and result rules → user can edit before posting.
- Shows remaining AI uses for the day.

## 13. Live Updates (WebSocket) 🟢 V1

- Connect to `wss://api.oinkcast.com/ws/rooms/<roomId>/` when a room page opens.
- Events received: `pick_made` (new totals), `prediction_created`, `prediction_locked`, `prediction_resolved`, `prediction_cancelled`, `member_joined`.
- **Auto-reconnect** with backoff, then re-fetch the room's current state.

## 14. Server Wake-Up Loader 🟢 V1

- The free backend sleeps after 15 minutes idle.
- If a request takes long, show *"Piggy is waking up… 🐷💤"* with the sleepy piggy sprite.

## 15. Store 🔵 V2

- List of grid sizes and palettes with coin prices.
- Owned items marked "Owned ✓".
- Buy confirms the price and updates the piggy bank balance.

## 16. Paid Room Tiers 🔵 V2

- Room settings shows the current tier and member count.
- Upgrade page: tier 1 (up to 100) or tier 2 (up to 500), monthly price.
- Redirects to PayMongo checkout, then back to the room.
- If unpaid and over 30 members: banner "This room isn't accepting new members right now."

## 17. AI Coin Starter 🔵 V2

- "Describe your coin" text box → AI design appears in the editor to adjust.
- Shows the coin cost and daily uses left.

## 18. Piggy Commentary 🔵 V2

- Speech bubble from the pixel piggy on win, loss, big upset, going broke, gift collected.

## 19. 8-bit Sounds 🔵 V2

- Sounds for collect, pick, lock and win.
- Mute button, remembered per user.

## 20. Oinkcast Admin Dashboard 🟢 V1

A separate area at `/admin`, only for Oinkcast Admins. It uses the same pixel style but calmer (see STYLES.md).

- **Access:** the link only appears for admins, and every admin API call is checked on the server. Admins must have **2FA** turned on.
- **Overview (metrics):** number cards for:
  - Total users, new sign-ups (today, 7 days), active users (today, 7 days)
  - Rooms (public and private), predictions and picks today
  - Coins in circulation, coins from gifts today
  - Pending reports, coin designs waiting for review
  - AI uses today, **emails sent today / 300**
- **Users:**
  - Search by username or email, filter by banned, unverified, new
  - User page: balance, coin history, rooms, reports, login method, email verified, joined, last active
  - Actions: ban or unban (reason), adjust coins (reason required, shows before and after), resend verification, send password reset, delete account
  - Dangerous actions use a confirm dialog that asks the admin to type the username
- **Moderation:** reports list, coin designs waiting for review (approve or reject), delete rooms or predictions, cancel and refund predictions.
- **System settings:** a form grouped by Coins, Rooms, AI, Accounts and Site. Shows who changed each setting and when. Changes need a confirm step.
- **Audit log:** list of admin actions with filters (admin, action, user, date).
- **Admins (Super Admin only):** add or remove Oinkcast Admins.

### Admin Upgrades 🔵 V2
- **Charts** over time from daily metrics snapshots
- **Money metrics:** paid rooms, monthly recurring revenue, failed payments
- **Store management:** add, edit or hide items and set prices
- Subscription and payment details on room and user pages

## 21. Later ⚪

- Weekly room recaps view
- Shareable result images for social media
- Referral invite page
- Mobile app (same API)

## 22. Environment Variables 🟢 V1

| Name | Example |
|---|---|
| `VITE_API_URL` | `https://api.oinkcast.com` |
| `VITE_WS_URL` | `wss://api.oinkcast.com/ws` |

Anything starting with `VITE_` is public. Never put secrets in the frontend.

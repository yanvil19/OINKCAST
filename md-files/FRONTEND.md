# Oinkcast: FRONTEND 🐷🎨

The React app people see and use: piggy bank, rooms, predictions, pixel coins and frames.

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
| Styling | **Tailwind CSS v4** (theme set in CSS, see STYLES.md section 6) |
| Routing | **React Router** |
| Server data (fetching, caching) | **TanStack Query** (required, see CODING-RULES.md) |
| Live updates | Browser **WebSocket** to Django Channels |
| Pixel coin editor | HTML **canvas** or a grid of buttons |
| QR code (2FA setup) | **uqr**: turns the setup link into squares, drawn with `PixelArt` (no other dependencies) |
| Hosting | **Cloudflare Pages** (see HOSTING.md) |

## 2. Folder Structure 🟢 V1

```
frontend/
├── public/
│   ├── sprites/            # pixel piggy, gift box, icons
│   └── theme-init.js       # picks the light or dark theme before the first paint
├── src/
│   ├── api/                # client.ts (cookies, CSRF, errors) + one file per area: auth, me, siteConfig...
│   ├── realtime/           # WebSocket connection + auto-reconnect
│   ├── components/         # shared UI: Button, Card, CardPage, Checkbox, Modal, Loader, PagedList, Pagination, PixelArt, DesignIcon, PiggyFace, QrCode
│   ├── features/
│   │   ├── auth/           # login, sign-up, verify email, forgot/reset password, 2FA step
│   │   ├── onboarding/     # welcome step: username, age, Terms
│   │   ├── account/        # change password, email, username; 2FA setup; delete account
│   │   ├── legal/          # Terms, Privacy, Community Rules, Help pages
│   │   ├── admin/          # Oinkcast Admin dashboard
│   │   ├── piggybank/
│   │   ├── rooms/
│   │   ├── predictions/
│   │   ├── minigames/      # minigame views (one line per game), start form, replay dialog; pigRace/ and pigSplash/ draw their pigs and play the replay, pigs/ has what both draw with
│   │   ├── designer/       # the pixel designer for room coins and profile frames
│   │   ├── profile/        # my profile: my frame, coin history
│   │   ├── reports/
│   │   ├── ai-helper/
│   │   ├── theme/          # light or dark choice, ThemeToggle, the theme paint and its pig cursor
│   │   ├── store/          # 🔵 V2
│   │   ├── billing/        # 🔵 V2
│   │   └── sounds/         # 🔵 V2
│   ├── pages/
│   ├── hooks/              # shared query hooks: useMe, useSiteConfig, usePagedQuery
│   ├── styles/
│   │   └── index.css       # Tailwind v4 import + @theme tokens (no tailwind.config.js)
│   ├── test/
│   │   ├── setup.ts        # Vitest setup (jest-dom matchers, fake backend, cleanup between tests)
│   │   ├── fakeApi.ts      # fake Django answers for fetch, so tests never reach a real server
│   │   ├── renderApp.tsx   # renders the whole app at an address, for page tests
│   │   └── sampleData.ts   # sample /api/config and /api/me answers
│   ├── App.tsx             # providers: TanStack Query cache + router
│   ├── routes.tsx          # every route from section 3 (tests load it into a memory router)
│   └── main.tsx
├── index.html
├── vite.config.ts
└── package.json
```

## 3. Pages and Routes

| Route | Page | Version |
|---|---|---|
| `/` | Home: the landing page for visitors (below); my rooms, piggy bank, gift box for players | 🟢 V1 |
| `/login` | Login (Google, Discord, email) | 🟢 V1 |
| `/login/2fa` | Enter the authenticator code (accounts with 2FA, i.e. admins) | 🟢 V1 |
| `/welcome` | Welcome step: age, Terms (and username and country for Google and Discord accounts) | 🟢 V1 |
| `/explore` | Browse public rooms: search by name, "Join" (or "Full", or "Joined" for rooms I'm in) | 🟢 V1 |
| `/join/:code` | Join a room by invite code (no login needed to open it) | 🟢 V1 |
| `/rooms/new` | Create room + design coin | 🟢 V1 |
| `/rooms/:roomId` | Room: predictions, live totals, members | 🟢 V1 |
| `/rooms/:roomId/settings` | Room settings, mods, invite code, coin design, delete room | 🟢 V1 |
| `/profile` | My profile: my pixel frame, username, join date, balance, "Account settings" and "Log out", the frame designer (section 10), and the coin history (newest first, 10 lines a page, with prediction words: Pick, Reward, Coins back; a line about a prediction links to its room) | 🟢 V1 |
| `/signup` | Sign up with email | 🟢 V1 |
| `/verify-email/:key` | Confirm email from Brevo link | 🟢 V1 |
| `/forgot-password` | Ask for a reset link | 🟢 V1 |
| `/reset-password/:key` | Set a new password from Brevo link | 🟢 V1 |
| `/settings/account` | Change password, email, username and the optional country; delete account | 🟢 V1 |
| `/settings/security` | Set up 2FA (shown to admins) | 🟢 V1 |
| `/terms`, `/privacy`, `/rules`, `/help` | Legal and help pages (no login needed) | 🟢 V1 |
| `/admin` | Oinkcast Admin: overview metrics | 🟢 V1 (admins only) |
| `/admin/users` | User search and list | 🟢 V1 (admins only) |
| `/admin/users/:userId` | User details and actions | 🟢 V1 (admins only) |
| `/admin/moderation` | Reports, coins, frames and text waiting for review, room lookup (`?queue=reports\|coins\|frames\|text\|rooms`) | 🟢 V1 (admins only) |
| `/admin/settings` | System settings (admins view them, the Super Admin changes them) | 🟢 V1 (admins only) |
| `/admin/audit-log` | Admin action history | 🟢 V1 (admins only) |
| `/admin/admins` | Add or remove admins | 🟢 V1 (Super Admin only) |
| `/admin/metrics` | Charts over time, money and store metrics | 🔵 V2 (admins only) |
| `/admin/store` | Manage store items | 🔵 V2 (admins only) |
| `/store` | Store: frame sizes, palettes | 🔵 V2 |
| `/room/:roomId/upgrade` | Choose paid room tier, pay | 🔵 V2 |

**Back links:** a page that sits under another page starts with a `BackLink` above its label: a left arrow and *"Back to ..."*. It always goes to that page (not back in the browser's history), so it also works on a page opened from a link or a new tab.

| Page | Back link |
|---|---|
| `/login`, `/signup`, `/join/:code`, `/explore`, `/rooms/new` (step 1 only), `/rooms/:roomId`, `/profile`, `/terms`, `/privacy`, `/rules`, `/help` | "Back to home" (`/`) |
| `/forgot-password` | "Back to login" |
| `/rooms/:roomId/settings` | "Back to {room name}" |
| `/settings/account` | "Back to your profile" |
| `/settings/security` | "Back to account settings" (not while new recovery codes are on screen: "I saved them" goes on from there) |
| `/admin/users/:userId` | "Back to users" |

Pages without one: home, the welcome step, the 2FA login step (it has "Log in with another account"), the email-link pages (they end with their own button), the other admin pages (the admin menu is always there), and the error pages (they end with "Back to the home page").

### Landing page 🟢 V1

What visitors see at `/` (`features/landing/LandingPage`), from top to bottom:

- **Coins in every piggy bank:** the total from `GET /api/landing` in Geist Pixel with the default coin, and *"Coins in every piggy bank"* under it. It asks again every 10 seconds while the tab is showing (the server counts once every 10 seconds anyway, which suits the free hosting). A new total glides to its number in 1.2 seconds (`useEasedNumber`), and jumps straight there with reduced motion. Screen readers get the total, not the numbers on the way.
- **The big isometric piggy bank** (`IsometricPiggy`, STYLES.md section 8).
- **Players online on a pixel world map** (`WorldMap`): *"{n} players online"*, then the map. Each country is made of square pixels (3 degrees each, from `scripts/make_world_map.py`) with two looks: an outline (nobody online) or solid (a player online there). For each player online in a country, one random pixel of that country is solid (`updateLitPixels`): pixels already lit stay lit when new numbers come in, a country with more players than pixels is fully lit, and players without a country only count in the number. A legend (*"Nobody online"*, *"A player online now"*) and a note: *"Each player online lights up a random pixel of the country they chose to share. The map never shows who they are or where exactly they are."*
- **About Oinkcast** (a short explanation, the free coins note, and *"Make an account"* / *"I already have an account"* buttons) and **About the developer** (a placeholder for now: *"I am still a student, please bear with me. Thank you so much! :>"*), side by side from `md`.
- The page title (*"Welcome to Oinkcast"*) is for screen readers only.
- **Online** comes from the server (BACKEND.md section 4, "Landing"). Every page of a logged-in player who finished the welcome step says "I'm here" (`POST /api/me/presence`) every 45 seconds while the tab is showing (`PresenceHeartbeat` in `AppLayout`).

### Lists show one page at a time

However long a list is, only the page on screen is loaded, and only that page loads again after a change. So 10,000 cancelled predictions cost no more than 10.

- `usePagedQuery` loads one page, and `PagedList` shows it with the `Pagination` controls under it (STYLES.md section 7). Never stack pages with "Show more": every refresh would load all of them again.
- **10 a page** in players' lists (coin history, my rooms, Explore, members, past predictions), **20 a page** in the admin area (`SHORT_PAGE_SIZE` and `LONG_PAGE_SIZE` in `api/pagination.ts`).
- While another page loads, the last one stays, faded and not clickable, and the list moves back to its top. If a page can't be loaded there's "Try again"; if only refreshing it fails, the page stays with the error above it.
- **A screen's main list** keeps its page in the address (`?page=3`, `usePageInAddress`), next to its search and filters, so "Back" and a reload open the same page: the coin history, my rooms, Explore, the admin users and the audit log. **A list that's one part of its screen** (members, past predictions, the moderation queues) remembers it only while it's open (`usePageNumber`).
- A new search or filter starts at page 1.
- The deck of active predictions is the one exception: see section 9.

## 4. Theme 🟢 V1

The details are in STYLES.md.

- Monochrome interface (black, white and grays) with thin borders, rounded cards and small uppercase mono labels.
- Fonts: Geist (body), Geist Mono (labels), Geist Pixel (logo, headings, coin numbers), bundled from npm.
- **Light and dark themes:** follows the device setting, with a System / Light / Dark icon toggle on the footer's copyright line. The choice is saved in `localStorage`, and `public/theme-init.js` applies it before the first paint.
- **Theme paint:** when a pick on the toggle changes the colors, a pixel pig cursor changes the header, then the main section, then the footer. On each part it drags a selection box like on a desktop, and the part switches to the new colors when the cursor reaches its bottom-right corner. It takes 3 seconds (STYLES.md section 10). It uses the browser's View Transitions API (`features/theme/themePaint.ts`). Browsers without it, and players who turn off animations, get the instant switch.
- Pastel colors only for game data: answer bars, coin designs, profile frames, status messages.
- Pixel art (sprites, coin designs, frames) is drawn with crisp edges at whole-number scales, so it stays sharp.
- Shared components: `Button`, `Card`, `Modal`, `AnswerBar` (prediction bar), `CoinIcon`, `FrameIcon`.
- Pixel piggy mascot states: idle, bounce (collect), cheer (win), sad (broke), sleepy (loading). The piggy's face also sits on the left of the logo.
- **No emojis and no em dashes** in any text players see (STYLES.md section 13).

## 5. Login 🟢 V1

- Buttons for Google and Discord (only the ones `/api/config` lists in `login_providers`), and the email form.
- Uses django-allauth headless API with session cookies (`credentials: "include"` on every request).
- Every request goes through `src/api/client.ts`. It sends the CSRF token from the `csrftoken` cookie (asking `/api/config` for one first if the browser has none) and turns every failure into an `ApiError` with a stable `code`.
- After login, each account type goes to its own landing page: players to `/`, Oinkcast Admins and the Super Admin to the admin dashboard `/admin` (the logo still takes them to the player home). A new account goes to the welcome step `/welcome` first. Someone already logged in who opens `/login` or `/signup` goes to their landing page the same way.
- Protected pages (`/settings/...`, `/admin`) redirect visitors to `/login`.
- Google and Discord logins start with a form post to allauth and always come back to `/login` (the `callback_url`): logged in, the page goes home; with `?error=<code>`, it shows a message.
- Login messages:
  - Wrong email or password: *"That email and password don't match. Try again."*
  - Email not verified yet (allauth emails a new link): *"Check your inbox! We sent a link to verify your email. Open it, then log in."*
  - Switched-off account (banned): *"This account can't log in right now. If you think that's a mistake, contact support."* It doesn't say "banned".
  - Too many tries (allauth answers 429): *"Too many tries. Wait a few minutes and try again."*
- The top bar shows "Log in" to visitors, and the username to players. The username links to the profile (`/profile`), with my own frame next to it once players may see it; on phones a person icon (or my frame) takes its place. Oinkcast Admins and the Super Admin also see an "Admin" link to `/admin`. There's no "Log out" in the top bar.
- **Log out** is a button on the profile page, next to "Account settings" (`useLogOut`). The profile only opens after the welcome step, so the welcome step has its own *"Wrong account? Log out"* line under the form. Logging out ends on the login page (`/login`) for every account type. The page forgets everything saved for the old player, and Back doesn't return to their pages.
- If the account has 2FA, allauth asks for the code next: go to `/login/2fa`.
  - One field takes the code from the authenticator app or a recovery code. A wrong code shows *"That code didn't work. Codes change every 30 seconds, so type the newest one."*
  - allauth waits about 15 minutes for the code. After that, or when nobody typed a password first, the page goes back to `/login`.
  - "Log in with another account" ends the half-done login (log out), then goes to `/login`.
  - Google and Discord logins of an account with 2FA come back to `/login` waiting for the code: the login page sends them on to `/login/2fa`.
- If `/api/me` says the welcome step isn't done (`needs_onboarding`), every page except the legal pages redirects to `/welcome`. The pages links in emails open (`/verify-email/:key`, `/reset-password/:key`) don't redirect either: the key in the link would be lost.
- If Google or Discord login fails because the email already has an account, show: *"This email already has an Oinkcast account. Log in with your email and password."*

### Welcome Step 🟢 V1
- Email sign-ups picked their username and country on the sign-up form (section 6), so for them the page says *"Confirm your age and accept the Terms, and you're in."* and shows only the two checkboxes. If the server refuses the sign-up username (`content_flagged`, the AI's Community Rules check), it puts the account back on a placeholder. The page asks for `/me` again, which now says `needs_username`, so the message stays and the page turns into the Google and Discord version below: the Username field, and the country starting on the one chosen at sign-up. A reload shows the same.
- Google and Discord accounts (`needs_username`) also get *"Pick a username and you're in."* and these two fields:
  - Pick a username (3–20 letters, numbers or `_`), with a live "is it free?" hint (the server's message, e.g. *"That name is free!"*) once the user stops typing for 400ms. The server checks the name again when the form is sent.
  - Optional "Country (optional)" drop-down (`CountryField`) under the username: "Don't share my country" (chosen at first), then every country on the landing page's world map by name. Under it: *"Optional. Your country is only used for the world map on Oinkcast's front page: while you're online, one pixel of your country lights up. It isn't used anywhere else, it never shows your exact location, and nobody can see which country you chose."* The country is never guessed from the IP address or a Google/Discord account.
- Checkbox: *"I'm at least {minimum_age} years old"* (minimum age comes from `/api/config`).
- Checkbox: *"I agree to the Terms of Service and Community Rules"* (links open in a new tab).
- Button: *"Let's go!"*. On success, show the welcome coins bouncing into the piggy (*"You got 100 welcome coins!"*), with a "Continue" button to the landing page.
- When only the Terms changed, the page shows just the Terms checkbox, then goes straight to the landing page (no coins the second time).
- Under the form: *"Wrong account? Log out"* (section 5).
- Visitors who aren't logged in are sent to `/login`, and players who are done are sent to their landing page.

## 6. Account Emails (Brevo) 🟢 V1

The emails are sent by the backend through Brevo. The frontend provides the pages the email links open.

- **Sign up (email):** email, username, password (at least 8 characters, not only numbers) and the optional country; the server's message shows when a rule fails (e.g. *"That username is taken. Try another one!"*). After signing up, show *"Check your inbox! We sent a link to verify your email."* with a "Resend email" button.
  - The username field shows the rules (*"3 to 20 letters, numbers or _."*) but no live "is it free?" hint: that check needs a login, so the server checks the name when the form is sent.
  - The country is the same `CountryField` as the welcome step (section 5): "Don't share my country" is chosen at first, and the note says it's optional and only used for the world map on the front page.
  - allauth can only resend codes, not links. "Resend email" logs in again with the email and password the player just typed: logging in with an unverified email makes allauth send a new link.
  - allauth sends at most one link every 3 minutes, so the button counts down from 3:00 after each email (*"Resend email in 2:59"*).
  - An email that already has an account gets the same "Check your inbox!" (allauth emails the owner instead), and its resend says a new link was sent too, so the page never tells who has an account.
  - If the email was verified in the meantime, the resend just logs the player in.
  - While registration is closed, the page shows *"Oinkcast isn't taking new players right now. Check back soon."* instead of the form.
- **Verify email page:** reads the key from the link and confirms it once, then shows *"Your email is verified!"* with a "Log in" button (confirming doesn't log anyone in). An old, used or made-up key shows *"This link expired"* with a "Log in" button: logging in with an unverified email sends a new link.
- **Forgot password** (the login page links to it): enter email → always show the same message: *"If an account exists for this email, we sent a reset link."* (never say whether the email exists). allauth emails only accounts that exist, at most 3 links an hour for the same email.
- **Reset password page:**
  - Checks the key from the link first, so nobody types a new password into a dead link. Reset links work for 1 hour and only once (`PASSWORD_RESET_TIMEOUT`). An old, used or made-up key shows *"This link expired"* with a "Get a new link" button to `/forgot-password`.
  - New password, typed twice: two different passwords show *"The two passwords don't match. Type the same one twice."* without sending anything. The server's password rules apply, like at sign-up.
  - Then *"Password changed!"* with a "Log in" button: resetting doesn't log anyone in. allauth emails *"Your password was reset"*.
- **Account settings:** (reached from the "Account settings" button on `/profile`)
  - **Change password:** current password + new password. The user gets a "password changed" email.
  - **Change email:** enter new email → *"Check your new inbox to confirm."* The email only changes after the link is clicked. allauth asks to confirm it's you first when the last login was over 5 minutes ago.
  - **Change username:** same rules as the welcome step; shows when the next change is allowed (once every 30 days).
  - **Country:** the same optional drop-down and note as the welcome step, with "Save country" (disabled until the choice changes), then *"Your country choice is saved."* "Don't share my country" stops sharing it.
  - Google and Discord users see their login provider instead of password options.
  - Admins also see a link to `/settings/security` for their two-factor login.
  - **Delete account** (danger zone, Rose):
    - Explains what happens: personal data is removed, rooms you own are deleted and their open predictions refunded, your coins are gone.
    - Confirm dialog: type your username.
    - If the server says a fresh login is needed, ask for the password (email accounts) or send the user through Google/Discord again, then retry.
    - After deleting: log out and show *"Your piggy bank is closed. Bye for now."*.
- Show a friendly message if emails are temporarily unavailable (`email_limit_reached`): *"Piggy's mailbag is full for today. Try again tomorrow."*.

## 7. Piggy Bank and Daily Gift 🟢 V1

- Piggy bank shows the coin balance, always the same look. While it waits, the piggy blinks every 4 seconds (the idle state, STYLES.md section 8). It looks sad (and stops blinking) when it's empty: *"Your piggy is empty. Come back tomorrow for your gift."*
- Gift box:
  - **Ready:** wiggles, click to open → pops, coins (50 by default, set in system settings) bounce into the piggy.
  - **Not ready:** shows countdown "Next gift in 5h 12m", using the server's clock (`hooks/useServerNow.ts`).
- Both sit side by side on a Surface panel on the player home (`/`).
- The top bar shows the balance next to the default coin, linking home, with a small Rose dot while the gift is ready. On phones the username is hidden there to make room.
- Balance updates right after collecting and after picks or rewards (the answer's balance goes straight into the `/api/me` data).

## 8. Rooms 🟢 V1

- **Create room:** name, private or public, member limit (2–30 in V1), then design the coin.
  - `/rooms/new` has two steps: the details ("Next: design the coin"), then the coin designer with "Save coin" or "Skip, use the default coin". A coin waiting for an admin shows *"An Oinkcast admin will take a quick look at your coin first."* with "Go to your room".
- Each account can own up to 3 rooms. Hide or disable "Create room" at 3. (The home page's "Create room" button uses the server's `owned_room_count`, since the rooms I own can be on any page.)
- **Join:** invite link or room code (e.g. `BUNNY-7KQ2MX`), or from Explore for public rooms.
  - The invite link (`/join/<code>`) shows the code and a "Join room" button. Visitors see "You're invited!" with "Log in" and "Make an account": the browser remembers the code (localStorage), and after logging in, signing up or the welcome step they land back on the invite. The welcome step doesn't send invite links away before they're remembered.
  - **Have a room code?** on the player home: type the code and join.
- **My rooms:** the player home lists rooms I own or joined (newest first, 10 a page), each with its coin, name, private or public, members ("4 / 10") and my role badge, plus an "Explore" button.
- **Room page:** active predictions, past predictions, member list, room coin shown everywhere.
  - Desktop: predictions in the middle, the invite box (owner and mods) and members on the side. Phones: a "Predictions | Members" switch.
  - Visitors of a public room see "Join room" ("Room is full." when there's no space). Private rooms I'm not in show "Room not found", like rooms that don't exist.
  - Admins looking at a room they're not in see a read-only notice.
  - **Invite box:** the room code and "Copy invite link" (`/join/<code>`), which says "Copied!".
  - **Members:** everyone's frame next to their name. A frame someone drew opens bigger in a dialog (`MemberFrame`), with "Report frame" (section 11). The default piggy is only a picture.
  - **Leave room** asks first: picks stay in, and rewards still come.
- **Settings (owner):**
  - pick or remove mods, edit room details, edit coin
  - copy the invite link, or **make a new invite code** (confirm: "The old link will stop working")
  - **delete room** (Rose button, confirm by typing the room name; "Open predictions will be cancelled and everyone gets their coins back")
  - `/rooms/:roomId/settings`, from the owner's "Room settings" button on the room page. Cards for "Room details" (only changed fields are sent, then "Saved."), "Room coin" (the newest design and its review status, and which coin the room shows while that one waits or was rejected, "Edit coin" opens the coin designer), "Mods" ("Make mod" / "Remove mod" per member) and "Delete room"; the invite box with "Make a new invite code" sits on the side (first on phones).
  - Members and mods who open the link see "Only the owner can change this room". After deleting, the owner lands home with *"This room was closed."*
- Members and mods have a **Leave room** button. The owner doesn't (they delete the room instead).
- "Room is full." message when at the limit.
- If the room is deleted while someone has it open (`room_deleted` event), show *"This room was closed."* and go home.

## 9. Predictions 🟢 V1

- **Create (owner or mod):** question, 2–10 answers, timer (limits from `/api/config`), optional result rules.
  - "New prediction" above the list opens the form in a dialog (`Modal`) over the room. A click outside it doesn't close it, so nothing typed gets lost; "Close" or Escape does, and the focus goes back to the button. The form: "Question", "Answer 1", "Answer 2" ("Add answer", and a remove button once there are more than 2), "Picks close in", and "Result rules (optional)". "Post prediction" adds it to the active list, and the deck starts over at it (the newest card).
  - "Picks close in" is a row of round chips: **1m, 2m, 10m, 30m, 60m** and **Custom** (10m is chosen at first). Custom shows a number with Minutes, Hours or Days, and *"From 30 seconds to 7 days."* Chips outside the timer limits in the system settings aren't shown.
  - A custom timer outside the limits isn't sent: *"Picks can stay open from 30 seconds to 7 days."*
- **Active deck:** active predictions are a deck of cards (`PredictionDeck`), one at a time, newest on top, full width. The deck loops: after the last prediction comes the first again, and before the first comes the last. The cards right before and after the top one wait underneath it, out of sight. The moment the top card is dragged (or sent away with a button), the card it brings shows underneath, cut to the top card's height: dragging left shows the next prediction, dragging right the one before. After the swipe that card is simply the top card; after a spring-back it hides again. With two predictions the other one is underneath either way. The cards underneath can't be tapped or reached with the keyboard, and screen readers skip them.
  - Swipe the card left for the next prediction and right for the one before, like a dating app, with a finger, a pen or a mouse. The card follows the drag and tilts (up to 12 degrees). Let go after 80px and it swings out to the side, then tucks in under the new top card, like moving the top card to the bottom of the deck; less, and it springs back. With a single prediction the drag only follows a little (a rubber band) and springs back.
  - A drag starts only after 10px sideways (more sideways than up or down), so taps on answers and page scrolling still work, and a press on the "Coins" field selects text instead. The click at the end of a drag doesn't count.
  - Under the deck: Previous and Next arrow buttons (they loop around too), the place in the deck ("2 of 5", read out when it changes) and *"Swipe the card to see more."* With one prediction there are no controls.
  - The deck loads only the pages (20 predictions each) around its top card: the page the card is on, and the ones right before and after it (`deckPages.ts`). At most 3 pages, whether the room has 5 active predictions or 10,000. Since the deck loops, the first page's neighbor is the last page. Swiping onto another page loads that page's neighbors, and a card that's still loading can't be swiped to yet. The deck remembers which prediction is on top through live updates; if that one leaves the list (it got its result), the card that takes its place is on top. A new search starts over at the first card.
  - Past predictions stay a list, 10 a page with page numbers under it.
- **Search:** a "Search predictions" box above the list finds predictions by their question (any letter case) in the list that's showing, Active or Past (`search` on `GET /rooms/{id}/predictions`). It searches 0.3s after typing stops and keeps the last results on screen while the new ones load. No match: *"No active predictions match "dragons"."*
- **Pick:** choose an answer, enter coin amount, confirm. Show the most you can still put in: the smaller of your balance and the per-prediction limit minus what you already put in.
  - Members choose by tapping an answer on the card: each answer row of an open prediction is a radio choice, with a pixel radio (`PixelRadio`) next to its totals. The chosen row gets a clear highlight: an Ink border and ring on Surface. Arrow keys move between answers.
  - Under the answers, the pick form says *"Tap an answer above to pick it."* (then *"Your answer: Mochi"*), then "Coins": quick amounts (50, 250, 1,000, 5,000, each with the room's coin) and "Custom", which opens a "Coins" number field. "Up to N coins." and "Use the most" (fills Custom) sit below, then "Pick". Pick without an answer says *"Tap an answer above first."*; without an amount, *"Choose how many coins first."* A dialog confirms ("Put 20 coins on Mochi?").
  - Quick amounts above the per-prediction limit (`max_coins_per_pick`, lower for new accounts) aren't shown, so 5,000 only appears when the Super Admin raises the limit to 5,000 or more. Amounts above what I can still put in (balance, or what's left under the limit) show dimmed and can't be chosen. Nothing is chosen at first, and the choice clears after each pick.
  - After the first pick the answer stays the same: that row stays chosen, the other answers can't be chosen, and the form says "You picked Yes with 20 coins." and offers "Add coins".
  - With nothing left to put in (below), the answers are a plain list again.
  - Nothing left to put in: *"Your piggy is empty. Come back tomorrow for your gift."* or *"You put in the most coins one prediction allows."*
  - The answer to a pick updates the card, the balance in the top bar and the coin history right away.
- **Live totals:** `AnswerBar` per answer. Next to the answer: its votes, how many players picked it and their share of everyone who picked on the prediction, as a whole percent (*"3 votes [75%]"*, *"1 vote [25%]"*). The bar fills to that share. Under the bar: only the coins on that answer (*"70 coins"*). Each player picks one answer, so the answers' picker counts add up to everyone who picked.
- **Countdown:** "Locks in 5m 12s", in a Peach pill for the last 5 minutes.
- **Time bar:** under the countdown, a long monochrome bar (`PickTimeBar`) shows how much of the time for picks is left: full when the prediction is posted, empty when it locks (`created_at` to `locks_at`, on the server's clock). Gone once the prediction is locked.
- **Still going:** three pixel dots ("...") next to "Locks in..." or "Locked" while a prediction has no result yet. They hop up one after another in a wave (STYLES.md section 10). Resolved and cancelled predictions have none.
- **Locked:** picks close when the timer ends. Show "Locked" with a lock icon.
  - The countdown uses the server's clock: the browser compares `server_time` from the API with its own clock and corrects the difference.
- **Lock now (owner or mod):** closes picks before the timer ends.
- **Resolve (owner or mod):** pick the correct answer (locks first if the timer is still running).
- **Cancel (owner or mod):** refunds everyone.
  - These three are the "Mod tools" at the bottom of each open prediction. Each asks first ("Lock now?", "Give the result" with the answers to choose from, "Cancel this prediction?").
  - Resolving or cancelling reloads both lists, the balance and the coin history.
- **Nobody called it:** *"Nobody picked this one. Everyone got their coins back."*.
- **Forgotten predictions:** locked predictions show *"Refunded automatically if there's no result by {date}"*. Cancelled ones show why (cancelled by a mod, by an admin, no result in time, room closed).
- **Win moment:** pixel confetti and coins raining in the room's coin design.
  - Plays when a live `prediction_resolved` event says my pick was correct: a Mint "You called it!" message with the cheering piggy (eyes squeezed shut with joy, hopping) and the question, over 30 confetti pieces and 10 of the room's coins falling for about a second. A wrong pick shows "Not this time." with the sad piggy shaking its head. Refunds and predictions I didn't pick on show nothing.
  - The message goes away after 4 seconds and never blocks clicks. With reduced motion only the message shows (fading in).
- Past predictions list with results: "Correct answer" (Mint, check icon) and "Your pick" on the answers, then "You called it! N coins went to your piggy bank.", "Not this time.", or why everyone got their coins back.
- After `prediction_resolved` or `prediction_cancelled`, refetch `/api/me` so the balance updates (events never carry balances).

### Minigames 🟢 V1
Rules in MINIGAMES.md. A minigame round is a prediction card like any other, with a few differences:
- **Start (owner or mod):** "Minigames" next to "New prediction" opens a dialog: the minigame (one pixel-framed panel per game with its square pixel thumbnail and its name, Ink with a pixel arrow at the name when chosen; "Pig race" is chosen at first, and the chosen game's description shows below), "How many pigs" (2 to 6, 4 at first), the same "Picks close in" chips as a new prediction, and the game's own button ("Start the race", "Start the splash"). The round lands in the active list like a new prediction.
- **On the card (pig race):** above the answers, "The pigs": each pig's picture on grass, a dot in its answer color, its name and what changes how it runs (*"Tall, chunky legs, leaning forward, big head"*). After the race, its temper too (*"Starts fast and stops to sniff a lot."*).
- **On the card (pig splash):** each pig in its floatie, above its own glass of water and next to its faucet (2 columns on a phone, 3 wider), its name and what changes how deep it floats (*"Chubby, giant head, tiny floatie"*). After the splash, its temper too (*"Leaks fast, kicks a lot, never sips."*).
- Mod tools have no "Give the result": the game decides.
- **After picks close:** *"Picks are closed. The race starts in a moment."* (the pig splash: *"The pigs drop in a moment."*) The card loads the active list again after 1.5s, then every 5s, so the server plays the round (V1 has no background jobs).
- **Live race:** when `prediction_resolved` says `kind: "minigame"`, a wide dialog ("The race") plays the replay for everyone in the room: one Mint lane per pig with a dotted finish line, the pigs' legs moving, pauses acted out with no words (a trip tips the pig onto its snout, a sniff puts its head down, a nap lays it down with its eyes shut under a pixel "zZZ"), places (1st, 2nd...) as they finish, then *"Sir Mochi crossed the finish line first!"*. "Skip to the end", then "Watch again". Closing it shows the usual win or lose moment.
- **Live splash:** the same dialog ("The splash"), with one glass per pig. The pigs wait above their glasses, all drop at once, then float, kick and sip while a faucet drips into every glass, as the server's splash went, until the first glass overflows (*"Overflowed"* under it, then *"Sir Mochi overflowed its glass first!"*). Up to 4 glasses in a row on a computer are 3 or 4 times the art's size, 5 or 6 are 2 times. On a phone they wrap: 2 side by side, 4 as two rows of two, 5 and 6 as rows of three.
- **Later:** a played round's card has "Watch the race" (or "Watch the splash"), which opens the same dialog.
- With reduced motion the replay starts at the end.
- Adding a game: MINIGAMES.md section 2, "Adding a minigame".

## 10. Pixel Designer 🟢 V1

One designer (`features/designer/PixelDesigner`) for two things:
- **Room coin:** the owner, when making the room and in the room settings.
- **Pixel frame:** every player, for themselves, in the "Pixel frame" card on `/profile`. A frame is the player's own little picture. Others see it next to their name in the member list; the player also sees it on their profile and in the top bar. Without one, it's a default pink piggy.

How it works:
- **8×8 square frame** with the default palette and a transparent "eraser" color.
- Tools: draw, erase, fill, clear, undo.
- Free starter templates (heart, star, cat face, piggy) to start from. One that's bigger than the board isn't shown.
- Live preview at the three sizes the app uses (a blank design previews as the default one).
- Drag to draw with a mouse (main button only) or finger. One stroke is one undo step, and a stroke that changes nothing leaves nothing to undo. Each pixel is also a button ("Row 1, column 2: Mint"): the arrow keys move between them and Enter draws, so Tab passes the whole board in one step.
- Saved as a size and a list of colors (one per pixel) sent to the API.
- In V1, editing is free.
- A design that waits for an admin or was rejected says so, and what everyone sees until then: the last approved one, or the default one.

**Ready for the store:**
- The designer offers exactly what `GET /api/me/drawing-kit` says: the frame sizes, the palettes and the templates. Nothing about 8×8 or the default palette is written into it.
- With more than one size, a "Frame size" row of chips shows above the board (`SizePicker`). Changing the size keeps the drawing in the middle, and undo brings it back.
- With more than one palette, each gets its own row of swatches ("Pastel colors", "Neon colors").
- A drawing opens on the smallest frame it fits on. Coins drawn at 6×6, before frames were 8×8, open in the middle of an 8×8 one.
- Saved designs are drawn with the colors they carry (`DesignArt`), at the biggest whole-number scale that fits (STYLES.md section 7), so a bigger frame or a new palette needs no new code.

### Pixel Designer Upgrades 🔵 V2

- Bigger frames (9×9, 10×10 and up to 16×16) and extra palettes if owned.
- Redesigning a room's coin costs coins, with a confirm dialog showing the price.

## 11. Reports 🟢 V1

- "Report coin" button on the room page, and "Report frame" in the dialog that opens from a member's frame.
- Pick a reason, send, then show a thank-you message (`ReportDesignDialog`, the same one for both).
  - "Report coin" shows under a room's own coin (never the default coin) for anyone who can see the room, except its owner and Oinkcast admins (they use the moderation queue).
  - "Report frame" shows for a frame someone else drew (never the default one, and not for admins).
  - Reasons: "It's inappropriate", "It's hateful", "It's sexual", "Something else", plus optional details (up to 300 characters).
  - Reporting the same coin or frame again (`already_reported`) shows the same thank-you, since the first report is already with the admins.

## 12. AI Prediction Helper 🟢 V1

- "Help me write this" button on the create-prediction form.
- User types a rough idea → AI suggests question, answers and result rules → user can edit before posting.
- Shows remaining AI uses for the day.
  - Only shown while `/api/config` says `ai_features_enabled` (an API key and AI models are set, and admins haven't switched AI off).
  - "Help me write this" opens a "Your idea" box with "Write it for me" ("3 AI helps left today."). The draft fills the form, and *"Piggy wrote a draft below. Check it and change anything before you post it."* shows above it. Nothing is posted until the player presses "Post prediction".
  - The idea box is its own form, so Enter asks for a draft instead of posting. The server's message shows when the AI can't help (switched off, not answering, used up, idea not allowed).

## 13. Live Updates (WebSocket) 🟢 V1

- Connect to `wss://api.oinkcast.com/ws/rooms/<roomId>/` when a room page opens (members only).
- Events received: `prediction_created`, `pick_made` (new totals), `prediction_locked`, `prediction_resolved`, `prediction_cancelled`, `prediction_removed`, `member_joined`, `member_left`, `room_updated`, `room_deleted`.
- Each event carries `server_time` for clock correction.
- **Auto-reconnect** with backoff. Refresh the room snapshot whenever the server confirms the subscription, including the first successful connection.
- **Phones:** a phone that sleeps, switches apps or moves between Wi-Fi and mobile data can lose its connection without the page hearing about it. Coming back after 30 seconds or more, coming back while waiting for the next try, or getting online again reconnects right away.
- The socket only receives. Every action goes through the normal API.
- How it's built:
  - `src/realtime/useRoomSocket.ts` opens the socket (`ws://` or `wss://` on the `VITE_API_URL` host, or this site's host on a laptop, where Vite forwards `/ws`). Retries wait 1s, 2s, 4s... up to 30s, plus a little randomness. The server's 44xx close codes (not logged in, not a member, left or deleted, session ended, too many tabs) stop the retries. Too many tabs passes by itself, so that one is tried again when the player comes back to the page.
  - `features/rooms/useRoomLiveUpdates.ts` turns each event into a cache change: `pick_made` and `prediction_locked` change the prediction in place; `member_joined`/`member_left` change the count and reload the member list; new, finished or removed predictions reload the lists (and `/api/me` after a result); `room_updated` reloads the room. A played minigame (`prediction_resolved` with `kind: "minigame"`) opens its replay first, and my result shows after it closes.
  - While reconnecting, the room shows *"Live updates paused. Trying to reconnect..."*.
  - A socket that is still connecting when the page leaves is closed once it opens. Stopping the handshake halfway left the next socket stuck behind Vite's proxy (React runs effects twice in development).

## 14. Server Wake-Up Loader 🟢 V1

- The free backend sleeps after 15 minutes idle.
- If a request takes long, show *"Piggy is waking up..."* with the sleepy piggy sprite.
  - It shows in a small card at the bottom of the screen once page data has been loading for 3 seconds (`hooks/useIsServerSlow.ts`), and goes away when the server answers.
  - Only page data (queries) counts: actions like logging in are slow on purpose (password hashing).

### Maintenance Banner 🟢 V1

- While the Super Admin has maintenance mode on (BACKEND.md section 5), every page shows a Peach strip under the top bar (`MaintenanceBanner` in `AppLayout`), for visitors too: a clock icon, *"**Piggy is tidying up.** Picks, gifts, new rooms and new predictions are paused for a little while."*, then the Super Admin's `maintenance_message` if they wrote one.
- It comes from `/api/config` (`maintenance_mode`, `maintenance_message`). While maintenance is on, the page asks again every minute, so the banner goes away soon after it ends.
- An action the server pauses (`maintenance_mode` error) shows the server's message where the action was, and makes the page ask for `/api/config` again right away (`queryClient.ts`), so the banner shows without a reload.

## 15. Store 🔵 V2

- List of frame sizes and palettes with coin prices.
- Owned items marked "Owned" (with a check icon).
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

A separate area at `/admin`, only for Oinkcast Admins. It uses the same style but calmer (see STYLES.md section 17).

- **Access:** the link only appears for admins, and every admin API call is checked on the server. Admins must have **2FA** turned on, and log in with it.
  - If the API answers `admin_2fa_required`, show *"Set up 2FA and log in with it to use the admin area"* with a link to `/settings/security`.
  - The dashboard checks `/api/me` first: without 2FA (`has_two_factor`), it shows that message. With 2FA but a session that didn't log in with it (`admin_session_ready` off, e.g. 2FA was just set up), it asks for a code from the app: that counts as logging in with 2FA for the rest of the session.
- **2FA setup (`/settings/security`):** admins only (players see the not-found page, 2FA for players is ⚪ Later).
  - Off: what 2FA is, then "Set up 2FA": confirm it's you, scan the QR code (or type the key, shown in groups of 4), type the first code. Then the recovery codes show once, with "Copy codes" and "I saved them".
  - On: how many recovery codes are left, "Show codes", "Make new codes", and "Turn off 2FA" (Rose, after a warning that the admin area closes until 2FA is set up again).
  - **Confirm it's you:** allauth only allows changes to 2FA (and later the password and email) within 5 minutes of confirming, and logging in doesn't count. Email accounts type their password. Google and Discord accounts type a code from their app if they have 2FA, or get a code by email. When a change comes too late, the page asks again, then makes the same change.
  - The admin pages are loaded as a separate code chunk (lazy route), so regular visitors don't download them.
  - Visitors who open `/admin` go to `/login`. Players see the normal not-found page, the same way the admin API answers them with 404.
- **Layout (every `/admin/...` page):** the "Admin" badge at the top, then a side menu on a Surface panel (a row on phones) next to the page. The menu lists Home, Users, Moderation, System settings and Audit log, plus Admins for the Super Admin only.
- **Dashboard home (`/admin`):** a welcome with the role (Oinkcast Admin or Super Admin). The Super Admin's welcome also mentions changing the system settings and adding and removing admins; an Oinkcast Admin's says they can see the system settings but only the Super Admin changes them.
- **Overview (metrics):** number cards on the dashboard home, under the welcome, in groups (the server counts them at most every 5 minutes; the page says when):
  - **Needs attention:** open reports, coins waiting for review, frames waiting for review, text waiting for review
  - **Players:** all players, new today, active today, active in 7 days, banned
  - **Rooms and predictions:** rooms, public rooms, rooms made today, open predictions, predictions made today, results given today, picks today
  - **Coins:** coins in piggy banks, coins picked today, gifts collected today
  - **Limits:** **emails sent in 24 hours / 300** (the strip turns Rose above 80%), emails failed, emails skipped by the limit, AI helps, AI coin checks, AI frame checks and AI text checks today
- **Users:**
  - Search by username or email, filter by banned, unverified, new
  - User page: balance, coin history, rooms, reports, login method, email verified, joined, last active
  - Actions: ban or unban (reason), adjust coins (reason required, shows before and after), resend verification, send password reset, reset username (reason), delete account (reason)
  - Dangerous actions use a confirm dialog that asks the admin to type the username
  - **List (`/admin/users`):** a search box (username, email or id, sent 0.3s after typing stops) and the filters All, Banned, Unverified, New, Deleted. A table of user (with Super Admin, Admin, Banned and Deleted badges), email, coins, joined and last active, 20 a page, with *"Showing 21 to 40 of 1,312."* above it. On phones the table scrolls sideways inside its frame.
  - **User page (`/admin/users/:userId`):** the facts (email, verified, login method, 2FA, coins, last gift, rooms, picks, joined, last active), the ban reason, the rooms they own (links, deleted ones greyed), the newest 20 coin changes (adjustments say which admin and why) and the newest 20 admin actions on them.
  - **Pixel frame card:** the frame players see, with "Reject frame" (`UserFrame`), for a drawing nobody reported. Deleted accounts have the default one.
  - **Actions card:** "Resend verification email" (only when not verified), "Send password reset", "Reset username"; then Rose "Ban" (or "Unban"), "Adjust coins" and "Delete account". Every action except the two emails asks for a reason (saved in the audit log); ban, adjust coins and delete also ask to type the username. "Adjust coins" shows the balance now and after, refuses to go below 0, and allows up to 10,000 coins at once (the Super Admin up to 1,000,000). Deleting needs "confirm it's you" within 5 minutes. A success notice says what happened.
  - The actions are replaced by a short note on the admin's own page, other admins' pages and deleted accounts (the server refuses those too).
- **Moderation:** reports list, coins and frames waiting for review (approve or reject), **text waiting for review** (saved while the AI was unavailable: dismiss, or jump to the room/user to act), delete rooms, remove predictions, cancel and refund predictions.
  - `/admin/moderation` has five tabs (kept in `?queue=`, so the "Needs attention" cards' "Go to moderation" link and others can open one): **Reports**, **Coins**, **Frames**, **Text**, **Rooms**. Reports and Text filter by Open, Handled (`reviewed`) and Dismissed. A success notice at the top says what happened, since handled items leave the open list.
  - **Reports:** coins and frames in one list. The design as it was reported, the room (a link, or "Deleted") or the player and the room they were seen in, the reason and details, who reported it and when, and where that design is now (shown, waiting, rejected, or replaced by its owner). When another one is shown now, that one is next to it. Open reports: "Reject reported coin" or "Reject reported frame" (also after it was replaced, so it can't come back), a second reject button when another one is shown now, "Mark handled", "Nothing wrong", and Rose "Delete room" for coins. A frame report says when the account is deleted.
  - **Coins** and **Frames:** each design waiting for review with its room or player and why it waits (the AI's reason, that an admin rejected one before, or that the AI was off or unavailable): "Approve" or "Reject" (`DesignReviewCard`, the same one for both). If its owner saved another design in the meantime, approving says so and shows the new one.
  - Designs to review are drawn on White and on Coin Ink side by side (`ReviewDesign`), the same in both themes.
  - **Text:** the kind (username, room name, prediction), the text, its author (link to their admin page) and room. Open items: "Looks fine" (dismissed), "Mark handled", plus the fix: "Cancel and refund" and Rose "Remove prediction" for predictions, Rose "Delete room" for room names, or "Reset username on their page" for usernames.
  - **Rooms:** type a room number, "Find room": the room (link), its member count and Rose "Delete room", then its active or past predictions, each with "Cancel and refund" (open ones) and Rose "Remove prediction". For rooms and predictions nobody reported.
  - Every one of those actions asks for a reason (saved in the audit log); deleting a room also asks to type its name.
- **System settings (`/admin/settings`):** only the **Super Admin** changes them. Every admin sees who changed them last and when (*"Last changed by {username} on {date}."*).
  - **Super Admin:** a form grouped by Coins, Predictions, Rooms, AI, Accounts and Site. Under each field: what it does and its allowed range; timers typed in seconds also say how long that is (*"That's 7 days."*). Turning AI off shows: *"While AI is off, new coin designs wait for review and public text goes to the review queue."*
  - "Review changes" first checks every number against the server's ranges and lists what to fix. Then the confirm step shows a table of each changed setting with its value now and its new value, and "Save changes" or "Back to editing". Rules that compare two settings (e.g. the longest timer must be longer than the shortest) are checked by the server, and its message shows on the confirm step.
  - Saving needs a login or "confirm it's you" in the last 5 minutes (the server answers `reauthentication_required`): the page asks to confirm it's you, then saves the same changes.
  - **Oinkcast Admins:** the same groups as a list to read, with *"Only the Super Admin can change these settings."*
- **Audit log:** list of admin actions with filters (admin, action, user, date).
  - `/admin/audit-log`: an "Action" drop-down (All actions, or one), "From" and "To" dates (days in Asia/Manila), then a table of when, admin, action (with what changed: "+50 coins (150 to 200)", one line per changed setting, "Handled" or "Dismissed"), about (the user, room or prediction) and reason, 20 a page. Changing a filter goes back to page 1.
  - Picking an admin's or user's name in the table shows only their entries, as an "Admin: name" or "About: name" chip with an X to remove it.
  - Every filter lives in the address (`?admin=&action=&user=&from=&to=`). A user's admin page links to "Full history in the audit log" (`?user=`).
- **Admins (Super Admin only):** add or remove Oinkcast Admins.
  - `/admin/admins`: a table of the Super Admin and every Oinkcast Admin (name linking to their user page, email, and whether 2FA is on: "Off, can't open the admin area yet"). Each Oinkcast Admin has a "Remove" button; the Super Admin has none. 20 a page.
  - **Add an admin:** search players by username, email or id (the same search as `/admin/users`, first page only). Each result has "Make admin", except admins, banned and deleted accounts (the server refuses those).
  - Adding and removing open a confirm dialog that says what changes ("They need 2FA before the admin area opens for them", or "Their past actions stay in the audit log"). Both need a login or "confirm it's you" in the last 5 minutes: the dialog asks to confirm it's you, then makes the same change.
  - Only the Super Admin sees "Admins" in the admin menu, and the dashboard home's "add or remove admins" links here. An Oinkcast Admin who opens the address sees *"Only the Super Admin can add or remove admins."*

### Admin Upgrades 🔵 V2
- **Charts** over time from daily metrics snapshots
- **Money metrics:** paid rooms, monthly recurring revenue, failed payments
- **Store management:** add, edit or hide items and set prices
- Subscription and payment details on room and user pages

## 21. Legal and Help Pages 🟢 V1

- `/terms`, `/privacy`, `/rules`, `/help`: plain pages, readable body font, no login needed.
- Terms, Privacy and Community Rules are the final versions, with no draft note. When one changes, `TERMS_VERSION` goes up in the backend, so players accept them again (see PROJECT-PROTECTION.md section 12).
- Help explains: how the daily gift works, how rewards are calculated (with a small example), that owners and mods decide results, and that coins have no real-world value.
- **Footer on every page:** *"Oinkcast coins are free game points. They can't be bought, sold, traded or exchanged for money or prizes, and they have no real-world value."*, links to Terms, Privacy, Rules and Help, and `© 2026 Oinkcast`.
- Sign-up and the welcome step link to the Terms and Community Rules.

## 22. Later ⚪

- Weekly room recaps view
- Shareable result images for social media
- Referral invite page
- Mobile app (same API)

## 23. Environment Variables 🟢 V1

| Name | Example |
|---|---|
| `VITE_API_URL` | `https://api.oinkcast.com` (leave empty locally: Vite forwards `/api`, `/_allauth` and `/ws` to Django) |

The live updates socket uses the same host as `VITE_API_URL`. A build on Cloudflare Pages without an `https://` `VITE_API_URL` stops with an error (`vite.config.ts`).

Anything starting with `VITE_` is public. Never put secrets in the frontend.

**Preview deployments** on `*.pages.dev` can't log in to the real API, because the login cookie belongs to `oinkcast.com`. Use them for looking at pages, not for testing login.

**Phones and browsers:** iPhones and iPads with iOS 16.4 or newer (every browser there uses Safari's engine), Android with Chrome 111 or newer, and the same versions on computers. Older ones don't understand the CSS that Tailwind v4 makes. Layouts are checked from 320px wide.

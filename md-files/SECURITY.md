# Oinkcast: SECURITY 🐷🔒

How Oinkcast protects accounts, coins, rooms and data.

**Version labels**
- 🟢 **V1**: part of version 1 (first launch)
- 🔵 **V2**: part of version 2
- ⚪ **Later**: after version 2

**Main things to protect**
1. **Coins**: no duplicating, stealing or farming coins
2. **Accounts**: no account takeovers
3. **Rooms and predictions**: only the right people can create, resolve or cancel
4. **Users**: no harmful content, no leaked personal data
5. **Money** 🔵 V2: payments handled safely, and real money never touches coins

---

## 1. Golden Rules 🟢 V1

- **Never trust the browser.** Every check (balance, role, lock time, limits) happens on the server.
- **Coins only move through `piggybank/services.py`**, inside a database transaction.
- **Secrets live in environment variables**, never in code, Git or the frontend.
- **Coins are never stored in Redis.** Only PostgreSQL holds coins and picks.
- **Real money never buys coins**, and coins never turn into money.

## 2. Login and Accounts 🟢 V1

- Use **django-allauth** for Google, Discord and email login. Don't build login from scratch.
- Email login: **Argon2id** password hashing with OWASP's settings (19 MiB, 2 passes, 1 thread: `apps/accounts/hashers.py`), minimum password length, and Django's password validators. Django's default (PBKDF2) keeps the free server busy for many seconds per login, and its own Argon2 settings take 100 MB. Older PBKDF2 hashes still work and are replaced at the next login.
- **Email verification** before an email account can pick or create rooms.
- **Rate limit** login, sign-up and password reset attempts.
- Sessions:
  - `SESSION_COOKIE_SECURE = True`, `SESSION_COOKIE_HTTPONLY = True`
  - `SESSION_COOKIE_SAMESITE = "Lax"`
  - Log out ends the session on the server.
- Banned users (`is_banned`) can't log in, pick or join rooms. Banning also turns off `is_active`, which ends their open sessions and WebSockets right away.
- **Welcome step first:** the API refuses everything except `/me`, `/me/onboarding`, `/me/delete`, `/config`, `/landing` and logout until the user has picked a username, confirmed the minimum age and accepted the Terms.
- **Google/Discord with an email that's already registered:** connect only if the provider verified the email **and** the existing account's email is verified. Otherwise refuse. This blocks "pre-registration" takeovers, where an attacker signs up with a victim's email (unverified) and waits for the victim to log in with Google.
- Email sign-ups pick their username on the sign-up form (same rules as the welcome step, AI-checked in the welcome step before anyone can see it). Google and Discord accounts get a random placeholder username (`piggy_xxxxxx`), never one made from their email address or provider name.

### Admin Account Protection 🟢 V1
- Change the **Django Admin** URL from `/admin/` to a secret path (`DJANGO_ADMIN_PATH`), and allow only the Super Admin.
- **Django Admin has no login form of its own.** Django's admin login doesn't know about allauth 2FA, so it would let a password alone in. Instead, it only accepts sessions that logged in through the frontend **with 2FA** and belong to `is_superuser`. Everyone else is sent to the frontend login.
- Only Oinkcast Admins can use the Oinkcast Admin dashboard, and keep the number of admins small.
- Turn on **two-factor authentication** for admin accounts (allauth's MFA module: authenticator app + recovery codes).
- Strong unique password stored in a password manager.

### Two-factor for Regular Users ⚪ Later
- Optional 2FA for room owners of large paid rooms.

## 3. CSRF, CORS and Cookies 🟢 V1

- Keep Django's **CSRF protection on** for all requests that change data. React sends the CSRF token in a header.
- **CORS:** only allow `https://oinkcast.site`, with credentials.
- `CSRF_TRUSTED_ORIGINS` lists only the real frontend.
- Use the same main domain (`oinkcast.site` + `api.oinkcast.site`) so cookies don't need `SameSite=None`.

## 4. Permissions (Who Can Do What) 🟢 V1

Every endpoint checks the user's role in that room on the server.

| Action | Owner | Mod | Member | Non-member | Oinkcast Admin |
|---|---|---|---|---|---|
| View private room | ✅ | ✅ | ✅ | ❌ | ✅ (for moderation) |
| Pick | ✅ | ✅ | ✅ | ❌ | Only as a normal member |
| Create prediction | ✅ | ✅ | ❌ | ❌ | Only if owner or mod |
| Lock prediction now | ✅ | ✅ | ❌ | ❌ | ❌ |
| Resolve prediction | ✅ | ✅ | ❌ | ❌ | ❌ (owners and mods decide) |
| Cancel and refund prediction | ✅ | ✅ | ❌ | ❌ | ✅ (moderation) |
| Remove (hide) prediction | ❌ | ❌ | ❌ | ❌ | ✅ (moderation) |
| Add or remove mods | ✅ | ❌ | ❌ | ❌ | ❌ |
| See invite code | ✅ | ✅ | ❌ | ❌ | ❌ |
| Make a new invite code | ✅ | ❌ | ❌ | ❌ | ❌ |
| Edit room and coin | ✅ | ❌ | ❌ | ❌ | Approve or reject coin only |
| Delete room | ✅ | ❌ | ❌ | ❌ | ✅ (moderation) |
| Leave room | ❌ (delete it instead) | ✅ | ✅ | ❌ | n/a |
| Report coin | ✅ | ✅ | ✅ | Public rooms only | ✅ |
| Upgrade or pay for room 🔵 V2 | ✅ | ❌ | ❌ | ❌ | ❌ |

**Site-wide actions**

| Action | Oinkcast Admin | Super Admin |
|---|---|---|
| View metrics | ✅ | ✅ |
| Search and view users | ✅ | ✅ |
| Ban or unban users | ✅ (not admins) | ✅ |
| Adjust coins (fix mistakes) | ✅ (reason required, max 10,000 per adjustment, not admins) | ✅ |
| Resend verification / send password reset | ✅ | ✅ |
| Reset an offensive username | ✅ (reason required, not admins) | ✅ |
| Review text saved while AI was unavailable | ✅ | ✅ |
| Delete user accounts | ✅ (not admins) | ✅ |
| View system settings | ✅ | ✅ |
| Change system settings | ❌ | ✅ |
| Add or remove admins | ❌ | ✅ |
| Use Django Admin | ❌ | ✅ |

- Write **one helper** (e.g. `require_room_role(user, room, "mod")`) and use it everywhere, instead of repeating checks.
- Same for admins: `require_oinkcast_admin(user)` and `require_super_admin(user)` on every `/api/admin/` endpoint.
- Use invite codes the user can't guess (`BUNNY-7KQ2MX`: about 36 bits of randomness, plus a rate limit on joining by code), and don't reveal private rooms in public lists or errors.
- Return "not found" instead of "forbidden" for private rooms the user isn't in.

## 5. Coin Safety 🟢 V1

### Race conditions
Two requests at the same time (e.g. double-clicking "Pick") must not spend coins twice.
- `transaction.atomic()` + `select_for_update()` on the piggy bank row.
- **A pick also locks the prediction row (first)** and re-checks status and lock time inside the lock. Otherwise a pick saved during a cancel or resolve would lose its coins.
- **Fixed lock order:** prediction → room → piggy banks sorted by user id. Every service follows it, so no deadlocks.
- Database rule: **balance >= 0** (CHECK constraint).
- Database rule: **one pick row per user per prediction** (unique constraint).

### Other limits with the same race
The "check, then save" pattern needs a lock for every limit, not just coins:
- **Room full:** joining locks the room row before checking `member_count`.
- **Max owned rooms:** creating a room locks the user's row before counting.
- **AI daily limit:** the `AIUsage` row is locked before checking and adding to `count`.

### One-time actions
- **Daily gift:** checked against `last_gift_at` inside the locked transaction.
- **Resolve and cancel:** lock the prediction row, check status is `open`, then give rewards or refunds. Running twice does nothing.
- **Reward math:** integer math, multiply before dividing; the rewards given must equal the coin pool exactly. Test this.

### Timing
- Picks are rejected if `now >= locks_at`, using **server time**, not the browser's clock.

### Ledger
- Every change writes a `CoinLedger` row with `balance_after`, so problems can be traced and fixed.
- Admins can't edit balances directly. Changes go through a logged `admin_adjust` entry.

## 6. Anti-Cheat (Coin Farming) 🟢 V1

The main risk: someone makes fake accounts, puts them in a private room, has them predict against their main account, and funnels coins to themselves.

**V1 protections**
- **Email verification** or social login required to pick.
- **New account limits:** up to 50 coins per prediction for accounts younger than 3 days (system settings).
- **Max coins per pick:** up to 1,000 coins per prediction (system setting). The limit counts the **total** on one prediction, including top-ups, so it can't be dodged with many small picks.
- **No coin transfers or gifting** between users.
- **Rate limit** account sign-ups per IP.
- Admin page to look at suspicious patterns: same accounts always losing to the same person, many new accounts in one room.

**More protections** ⚪ Later
- Flag rooms where most members are brand-new accounts.
- Reduce rewards from predictions where the resolver is also the top predictor, or show it publicly (transparency badge).

## 7. Rate Limiting 🟢 V1

Login, sign-up, password reset and email sending use allauth's `ACCOUNT_RATE_LIMITS`. Our own endpoints use `apps/common/rate_limits.py` (a counter per time window in the shared Redis cache). Limits (adjust as needed):

| Action | Limit |
|---|---|
| Login / sign-up / password reset | ~5 per minute per IP |
| Make a pick | ~10 per minute per user |
| Create prediction | ~10 per hour per room |
| Lock, resolve or cancel | ~30 per hour per user |
| Create room | ~3 per day per user |
| Join by invite code | ~10 per hour per user (stops code guessing) |
| Make a new invite code | ~10 per day per room |
| Save coin design | ~10 per hour per user |
| Save profile frame | ~10 per hour per user |
| Report | ~10 per day per user |
| Change username | Once every 30 days (plus ~10 tries per hour) |
| Delete account | ~3 per hour per user |
| AI prediction helper | Daily limit per user (`AIUsage` table) |
| WebSocket connections | A few per user at once |

**Which IP address counts:** the per-IP limits use the address in `CLIENT_IP_HEADER` (`CF-Connecting-IP` on Render, which Cloudflare always writes itself). Not `X-Forwarded-For`: Render keeps whatever a visitor puts there, so a new made-up address for every try would never reach a limit. When the header is set up but missing from a request, allauth refuses the request (403) instead of guessing.

Cloudflare's free protections also help in front of the frontend.

## 8. Input Validation 🟢 V1

- Use **Ninja schemas (Pydantic)** for every request: types, lengths, ranges.
- Limits:
  - Room name, question, answers: max length (e.g. 100–200 characters)
  - Answers: 2 to 10 per prediction
  - Coins per pick: whole number, > 0, <= balance, <= max coins per pick
  - Member limit: 2–30 (V1)
  - Timer: minimum and maximum length
- **Pixel designs (room coins and profile frames, one check for both):**
  - Exactly `size × size` pixels
  - Size must be one the player has: 8 for everyone in V1 (🔵 V2: also the sizes they own). Read from `drawing_kit_of(user)` on the server, never from the request
  - Every color must be from a palette the player has, or transparent (🔵 V2: also the palettes they own)
  - Reject anything else, so nobody can upload hidden data or huge payloads. The request itself is limited to 16 × 16 pixels before anything looks at it, and the database refuses sizes outside 6 to 16
- Limit request body size.

## 9. XSS and Safe Display 🟢 V1

- React escapes text automatically. **Never use `dangerouslySetInnerHTML`** for user text.
- Room names, questions and usernames are shown as plain text only.
- Coin designs and profile frames are drawn from validated color data, never from uploaded image files. The frontend only draws plain `#RRGGBB` colors and leaves anything else see-through (`drawableColor`), so a saved value can never become a link or other CSS.
- **Security headers** on the frontend (Cloudflare Pages `_headers` file, `frontend/public/_headers`):
  - `Content-Security-Policy` allowing only your own domain, the API and needed fonts
    - Scripts, styles, fonts and images: this site only (`'self'`). There are no inline scripts (the theme picker is the separate `/theme-init.js`) and the fonts are bundled, so nothing else is needed.
    - `connect-src`: the API (`https://api.oinkcast.site`) and its live updates socket (`wss://api.oinkcast.site`).
    - `form-action`: this site, the API, `https://accounts.google.com` and `https://discord.com`. "Log in with Google/Discord" posts a form to the API, which redirects to the provider, and browsers check each redirect after a form post.
    - `frame-ancestors 'none'`, `base-uri 'none'`, `object-src 'none'`.
    - The domains are written in the file (it can't read `VITE_` variables). Change them there if the domain changes.
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `X-Frame-Options: DENY` (and CSP `frame-ancestors 'none'`)
- Backend: Django's security middleware and `SECURE_*` settings.

## 10. HTTPS 🟢 V1

- HTTPS everywhere (Cloudflare and Render provide certificates).
- `SECURE_SSL_REDIRECT = True` behind the proxy (`SECURE_PROXY_SSL_HEADER`).
- `SECURE_HSTS_SECONDS` turned on once everything works on HTTPS.
- WebSockets use `wss://` only.

## 11. WebSocket Security 🟢 V1

- Wrap the Channels router with `OriginValidator(..., [FRONTEND_URL])` and `AuthMiddlewareStack`.
  - **Not** `AllowedHostsOriginValidator`: it compares the browser's origin (`https://oinkcast.site`) with `ALLOWED_HOSTS` (`api.oinkcast.site`) and would reject every real connection.
- On connect: reject if not logged in, the welcome step isn't done, or **not a member** of that room.
- WebSockets are **receive-only** for clients in V1. Picks and actions go through the normal API (which has the permission checks and rate limits). Ignore messages sent by clients.
- Only send room events to that room's group.
- Don't include private data (emails, balances of others) in broadcast events.
- A few connections per user at once. A connection that crashes gives its slot back too, otherwise a short Redis problem would lock players out of live updates.

## 12. AI Security 🟢 V1

- API key only on the server, in an environment variable.
- **Prompt injection:** users can type things like "ignore your instructions." So:
  - Put user text in a clearly marked section of the prompt and tell the model to treat it as data.
  - Treat AI output as **untrusted**: validate the JSON shape and lengths before using it.
  - AI output is only a **suggestion** shown to the user, who edits and submits it like normal input (and it passes normal validation).
- **AI never decides results** or moves coins.
- **The design checker fails safe** (coins and frames): error or timeout → `pending_review`, never auto-approve.
- **It sees the design on a light and a dark background**, so a drawing can't hide in White or Ink.
- **Daily limits per user**, so one player can't use up the free models' daily limits for everyone.
- The AI uses Google AI Studio's **free tier**. Keep its Google project **without billing**, so the AI can't cost money: at a limit, Google answers 429 and the next model is tried (BACKEND.md section 7).
- Don't send emails or other personal data to the AI. Send only what the feature needs. On the free tier, Google may use what's sent to improve its products, and human reviewers may read it (Gemini API Additional Terms).
- Google's terms also say: the free tier can't serve users in the European Economic Area, Switzerland or the UK, and the Gemini API can't be used in an app for people under 18 (Oinkcast's minimum age is 18).

### AI Coin Starter 🔵 V2
- AI output must pass the same pixel design validation (size, palette).
- The coin check still runs on AI-made designs.
- Charge coins in the same transaction as recording the use.

## 13. Content Moderation 🟢 V1

- AI checker for pixel designs (room coins and profile frames), AI text moderation for public rooms.
- Report button for coins and frames, reviewed in the admin. Both kinds follow the same rules below (`apps/cosmetics/services.py`), so a fix for one is a fix for both.
- A flagged design isn't shown: everyone keeps seeing the last approved one, or the default one. A reported design an admin rejects goes away, and the default one takes its place.
- **Rejected stays rejected:** once an admin rejects a design, every later design of that room (or that player's frame) waits for an admin, whatever the AI says. Otherwise the owner could save the same design again (right away, with one pixel changed, or after an approved one) until the AI lets it through.
- **Admins decide on what they saw:** approving or rejecting sends the pixels on the admin's screen. Approving is refused when the owner saved another design in the meantime (`design_changed`).
- **Reports keep a copy of the design**, so swapping it before an admin looks doesn't hide it. The reported design can still be rejected after it was replaced.
- **One open report per person and design**, and a frame counts once per player, whichever room it was seen in. A frame can only be reported by someone who can see its player in a room.
- A frame that waits or was rejected is only sent to its own player and to admins.
- Admins see designs on White and on Coin Ink, in both themes, for the same reason as the AI.
- Admin actions: reject design, delete room, ban user.
- Write simple **community rules** and link them on sign-up.

## 14. Secrets and Configuration 🟢 V1

- `.env` for local development, listed in `.gitignore`. Commit only `.env.example`.
- Production secrets set in Render (and Cloudflare for public frontend values only).
- `DEBUG = False` in production.
- Long random `SECRET_KEY`, different for local and production.
- If a key ever leaks (e.g. pushed to GitHub): **rotate it immediately**.
- Turn on GitHub **secret scanning** for the repo.

## 15. Dependencies 🟢 V1

- Pin versions in `requirements.txt` and `package-lock.json`.
- Turn on **GitHub Dependabot** alerts.
- Run `pip-audit` and `npm audit` now and then.
- Keep Django on a supported version and apply security releases.

## 16. Privacy and Personal Data 🟢 V1

- Collect only what's needed: username, email, login provider ID. allauth's copy of the Google or Discord profile (`SocialAccount.extra_data`, with the real name) is emptied before every save (`apps/accounts/signals.py`).
- The **country** is optional and chosen by the player (sign-up, welcome step or account settings), never guessed from the IP address. It's only used as a count per country on the landing page's world map, never shown next to a username, and it's emptied when the account is deleted.
- Other users see only usernames, avatars and pixel frames, never emails.
- Write a **Privacy Policy** and **Terms of Service**, following the Philippines' **Data Privacy Act of 2012**. Consider a lawyer's review before a public launch.
- Let users **delete their account** (`POST /api/me/delete`, also available to admins):
  - needs a fresh login (5 minutes) and typing the username
  - removes personal data: username replaced, email, avatar, pixel frame (and the copies of it on reports), country, password, social logins, 2FA and sessions removed
  - keeps anonymized coin ledger, picks and audit rows, so coin history still adds up
  - deletes rooms they own (open predictions refunded)
  - full details in BACKEND.md section 5, "Accounts"
- Decide a **minimum age** in the Terms, and keep the site's content suitable for it. The welcome step asks every user to confirm it (system setting, **18** until a lawyer reviews it). Only the confirmation time is stored, never a date of birth.
- Show clearly on the site: **coins are free, have no real-money value, and can't be bought or cashed out.**

## 17. Logging and Monitoring 🟢 V1

- Log important actions: logins, picks, resolves, cancels, admin adjustments, bans.
- Never log passwords, session cookies, API keys or full payment details.
- Render's logs are enough for V1.
- ⚪ Later: error tracking (e.g. Sentry) and uptime alerts.

## 18. Backups 🟢 V1

- Manual `pg_dump` before big changes and before launch.
- Store backups somewhere private, not in the Git repo.
- 🔵 V2: regular automatic backups once on paid plans.

## 19. Payments Security 🔵 V2

- Use **PayMongo checkout**. Card and e-wallet details never touch your server, and you never store them.
- **Verify the webhook signature** with `PAYMONGO_WEBHOOK_SECRET` on every webhook. Reject unsigned or invalid ones.
- **Idempotency:** store `paymongo_event_id` (unique) so the same event can't be processed twice.
- Only trust the **webhook** to mark a payment as paid, not the redirect back from checkout.
- Only the **room owner** can start or cancel a subscription.
- Room tier and member limit are always checked on the server.
- Real-money tables (`RoomSubscription`, `Payment`) never touch `PiggyBank` or `CoinLedger`.
- Keep receipts and records for taxes.

## 20. Store Security 🔵 V2

- Buying uses the same coin transaction rules (lock, check balance, ledger).
- Unique (user, item), so the same item can't be bought twice.
- The designers only accept frame sizes and palettes the player owns (checked on the server, in `drawing_kit_of`).
- A bought palette changes what a drawing looks like, not who checks it: the AI checker, the reports and the admin review stay the same for every size and palette.

## 21. If Something Goes Wrong 🟢 V1

1. **Stop the damage:** ban the account, disable the feature, or rotate the leaked key.
2. **Check the ledger and logs** to find what happened.
3. **Fix the bug** and add a test for it.
4. **Repair coins** with logged `admin_adjust` entries.
5. **Tell affected users** if their data or coins were affected.

## 22. Oinkcast Admin Security 🟢 V1

- **Server checks on every admin endpoint.** Hiding the admin link in React is not security.
- Admin endpoints return **404** to non-admins, so they don't reveal that the admin area exists.
- **2FA required** for all Oinkcast Admins and the Super Admin. Block admin endpoints (`403 admin_2fa_required`) until 2FA is set up **and** the current session logged in with it.
- **Least privilege:** only the Super Admin adds or removes admins and changes system settings (they can close sign-ups or pause the whole site). Admins can't act on other admins or themselves (ban, demote, delete, adjust coins).
- **Audit log for everything:** every admin write creates an `AdminAuditLog` row in the same transaction. The log is append-only and can't be edited from the dashboard.
- **Reasons required** for bans, coin adjustments and deletions.
- **Coin adjustments:**
  - Only through `piggybank/services.py` as `admin_adjust` ledger entries.
  - Show the before and after balance and ask for confirmation.
  - At most **10,000 coins** per adjustment for Oinkcast Admins (bigger fixes need the Super Admin).
  - Never used as prizes or favors (see PROJECT-PROTECTION.md).
- **System settings (Super Admin only to change, every admin can view):**
  - Validate every value (no negative gifts, member limit within allowed range, etc.).
  - Log old and new values.
  - Changes to coin settings take effect for new actions only, never change past picks or rewards.
- **Personal data:** admins see emails only where needed (user page, search). Don't show emails in lists exported or shared outside the dashboard.
- **Rate limit** admin actions and **log failed admin access attempts**.
- **Session safety:** shorter session lifetime for admins, and re-enter password (or 2FA) before dangerous actions like deleting accounts or changing settings.
- Remove admin access right away when someone stops helping.

## 23. Email Security (Brevo) 🟢 V1

- **API key** only in environment variables (`BREVO_API_KEY`). Restrict it in Brevo (e.g. to transactional email, and to known IPs if available).
- **2FA** on the Brevo account.
- **Domain authentication** (DKIM, DMARC) so nobody can easily fake emails from oinkcast.site.
- **Links:**
  - Verification and reset links are **random, single-use and expire** (allauth handles this).
  - Reset links expire after **1 hour**: set `PASSWORD_RESET_TIMEOUT = 3600`. allauth uses this Django setting, and its default is 3 days.
  - Links point only to `https://oinkcast.site`.
- **No account enumeration:** forgot password and sign-up never reveal whether an email is registered (`ACCOUNT_PREVENT_ENUMERATION`).
- **Notifications:** send "password changed" to the user, and "email changed" to the **old** email, so account takeovers get noticed.
- **Change email:** the new email only becomes active after it's verified. Ask for the current password before changing email or password.
- **After password reset or change:** log out other sessions.
- **Rate limit email sending** per user and per IP (resend verification, forgot password), so attackers can't spam inboxes or burn the 300/day limit.
- **Daily limit guard:** stop sending at the limit and log it, instead of failing silently.
- **Email content:** no passwords, no sensitive data, plain-text version included, no tracking of private details.
- `EmailLog` stores only type, status and time, never email content.

---

## Checklist

### 🟢 V1
- [ ] allauth login with email verification
- [ ] Admin URL changed, admin 2FA on
- [ ] Django Admin has no own login: only superuser sessions that used 2FA
- [ ] CSRF on, CORS limited to oinkcast.site, secure cookies
- [ ] One room permission helper used on every endpoint
- [ ] Coin transactions with row locks, balance CHECK, unique pick constraint
- [ ] Picks lock the prediction row first; fixed lock order everywhere
- [ ] Room joins, room creation and AI limits checked inside row locks
- [ ] Resolve, cancel and gift safe against running twice
- [ ] Welcome step (username, age, Terms) enforced on the server
- [ ] Social logins only connect to existing accounts when both emails are verified
- [ ] Account deletion removes personal data
- [ ] `PASSWORD_RESET_TIMEOUT = 3600`
- [ ] WebSockets use `OriginValidator` with `FRONTEND_URL`
- [ ] Max coins per pick and new-account limits
- [ ] Rate limits on login, picks, rooms, coin and frame saves, reports, AI
- [ ] Ninja schemas with length and range limits
- [ ] Pixel design validation for coins and frames (size, palette, transparent)
- [ ] Coins and frames: AI check fails safe, rejected stays rejected, reports keep a copy
- [ ] No `dangerouslySetInnerHTML`, security headers set
- [ ] HTTPS redirect and HSTS
- [ ] WebSocket auth, membership check, receive-only
- [ ] AI: server-only key, output validated, fails safe, daily and monthly limits
- [ ] `.env` in `.gitignore`, `DEBUG = False`, secret scanning on
- [ ] Dependabot on
- [ ] Privacy Policy, Terms, "coins have no money value" notice, account deletion
- [ ] Backup before launch
- [ ] Security tests from BACKEND.md section 10 passing
- [ ] Admin endpoints checked on the server, 404 for non-admins
- [ ] 2FA required for all admins
- [ ] Admins can't act on other admins or themselves
- [ ] Audit log for every admin action, reasons required
- [ ] Settings validated and logged
- [ ] Brevo API key secret, 2FA on Brevo, DKIM and DMARC set
- [ ] Email links single-use and expiring, no account enumeration
- [ ] Password changed and email changed notices sent
- [ ] Email sending rate limited, daily limit guard in place

### 🔵 V2
- [ ] PayMongo webhook signature check and idempotency
- [ ] Paid status only from webhooks
- [ ] Owner-only billing actions
- [ ] Store purchases use coin transaction rules
- [ ] Designers check owned sizes and palettes
- [ ] AI coin starter output validated and checked
- [ ] Regular automatic backups
- [ ] Admin store management actions logged
- [ ] Money metrics visible only to admins

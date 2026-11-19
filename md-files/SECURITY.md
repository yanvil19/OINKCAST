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
- Email login: Django's default password hashing (PBKDF2 or Argon2), minimum password length, and Django's password validators.
- **Email verification** before an email account can pick or create rooms.
- **Rate limit** login, sign-up and password reset attempts.
- Sessions:
  - `SESSION_COOKIE_SECURE = True`, `SESSION_COOKIE_HTTPONLY = True`
  - `SESSION_COOKIE_SAMESITE = "Lax"`
  - Log out ends the session on the server.
- Banned users (`is_banned`) can't log in, pick or join rooms.

### Admin Account Protection 🟢 V1
- Change the **Django Admin** URL from `/admin/` to something less obvious, and allow only the Super Admin.
- Only Oinkcast Admins can use the Oinkcast Admin dashboard, and keep the number of admins small.
- Turn on **two-factor authentication** for admin accounts (e.g. allauth's MFA module).
- Strong unique password stored in a password manager.

### Two-factor for Regular Users ⚪ Later
- Optional 2FA for room owners of large paid rooms.

## 3. CSRF, CORS and Cookies 🟢 V1

- Keep Django's **CSRF protection on** for all requests that change data. React sends the CSRF token in a header.
- **CORS:** only allow `https://oinkcast.com`, with credentials.
- `CSRF_TRUSTED_ORIGINS` lists only the real frontend.
- Use the same main domain (`oinkcast.com` + `api.oinkcast.com`) so cookies don't need `SameSite=None`.

## 4. Permissions (Who Can Do What) 🟢 V1

Every endpoint checks the user's role in that room on the server.

| Action | Owner | Mod | Member | Non-member | Oinkcast Admin |
|---|---|---|---|---|---|
| View private room | ✅ | ✅ | ✅ | ❌ | ✅ (for moderation) |
| Pick | ✅ | ✅ | ✅ | ❌ | Only as a normal member |
| Create prediction | ✅ | ✅ | ❌ | ❌ | Only if owner or mod |
| Resolve prediction | ✅ | ✅ | ❌ | ❌ | ❌ (owners and mods decide) |
| Cancel and refund prediction | ✅ | ✅ | ❌ | ❌ | ✅ (moderation) |
| Add or remove mods | ✅ | ❌ | ❌ | ❌ | ❌ |
| Edit room and coin | ✅ | ❌ | ❌ | ❌ | Approve or reject coin only |
| Delete room | ✅ | ❌ | ❌ | ❌ | ✅ (moderation) |
| Report coin | ✅ | ✅ | ✅ | Public rooms only | ✅ |
| Upgrade or pay for room 🔵 V2 | ✅ | ❌ | ❌ | ❌ | ❌ |

**Site-wide actions**

| Action | Oinkcast Admin | Super Admin |
|---|---|---|
| View metrics | ✅ | ✅ |
| Search and view users | ✅ | ✅ |
| Ban or unban users | ✅ (not admins) | ✅ |
| Adjust coins (fix mistakes) | ✅ (reason required) | ✅ |
| Resend verification / send password reset | ✅ | ✅ |
| Delete user accounts | ✅ (not admins) | ✅ |
| Change system settings | ✅ | ✅ |
| Add or remove admins | ❌ | ✅ |
| Use Django Admin | ❌ | ✅ |

- Write **one helper** (e.g. `require_room_role(user, room, "mod")`) and use it everywhere, instead of repeating checks.
- Same for admins: `require_oinkcast_admin(user)` and `require_super_admin(user)` on every `/api/admin/` endpoint.
- Use IDs the user can't guess for invite codes, and don't reveal private rooms in public lists or errors.
- Return "not found" instead of "forbidden" for private rooms the user isn't in.

## 5. Coin Safety 🟢 V1

### Race conditions
Two requests at the same time (e.g. double-clicking "Pick") must not spend coins twice.
- `transaction.atomic()` + `select_for_update()` on the piggy bank row.
- Database rule: **balance >= 0** (CHECK constraint).
- Database rule: **one pick row per user per prediction** (unique constraint).

### One-time actions
- **Daily gift:** checked against `last_gift_at` inside the locked transaction.
- **Resolve and cancel:** lock the prediction row, check status is `open`, then pay out. Running twice does nothing.
- **Reward math:** total paid out must equal the coin pool exactly. Test this.

### Timing
- Picks are rejected if `now >= locks_at`, using **server time**, not the browser's clock.

### Ledger
- Every change writes a `CoinLedger` row with `balance_after`, so problems can be traced and fixed.
- Admins can't edit balances directly. Changes go through a logged `admin_adjust` entry.

## 6. Anti-Cheat (Coin Farming) 🟢 V1

The main risk: someone makes fake accounts, puts them in a private room, has them predict against their main account, and funnels coins to themselves.

**V1 protections**
- **Email verification** or social login required to pick.
- **New account limits:** e.g. small max coins per pick for accounts younger than a few days.
- **Max coins per pick** (e.g. a cap or a percentage of the coin pool).
- **No coin transfers or gifting** between users.
- **Rate limit** account sign-ups per IP.
- Admin page to look at suspicious patterns: same accounts always losing to the same person, many new accounts in one room.

**More protections** ⚪ Later
- Flag rooms where most members are brand-new accounts.
- Reduce rewards from predictions where the resolver is also the top predictor, or show it publicly (transparency badge).

## 7. Rate Limiting 🟢 V1

Use Django Ninja's throttling or `django-ratelimit`. Suggested limits (adjust as needed):

| Action | Limit |
|---|---|
| Login / sign-up / password reset | ~5 per minute per IP |
| Make a pick | ~10 per minute per user |
| Create prediction | ~10 per hour per room |
| Create room | ~3 per day per user |
| Save coin design | ~10 per hour per user |
| Report | ~10 per day per user |
| AI prediction helper | Daily limit per user (`AIUsage` table) |
| WebSocket connections | A few per user at once |

Cloudflare's free protections also help in front of the frontend.

## 8. Input Validation 🟢 V1

- Use **Ninja schemas (Pydantic)** for every request: types, lengths, ranges.
- Limits:
  - Room name, question, answers: max length (e.g. 100–200 characters)
  - Answers: 2 to 10 per prediction
  - Coins per pick: whole number, > 0, <= balance, <= max coins per pick
  - Member limit: 2–30 (V1)
  - Timer: minimum and maximum length
- **Coin design:**
  - Exactly `size × size` pixels
  - Size must be 6 in V1 (🔵 V2: a size the owner actually owns)
  - Every color must be from an allowed palette or transparent (🔵 V2: palettes the owner owns)
  - Reject anything else, so nobody can upload hidden data or huge payloads
- Limit request body size.

## 9. XSS and Safe Display 🟢 V1

- React escapes text automatically. **Never use `dangerouslySetInnerHTML`** for user text.
- Room names, questions and usernames are shown as plain text only.
- Coin designs are drawn from validated color data, never from uploaded image files.
- **Security headers** on the frontend (Cloudflare Pages `_headers` file):
  - `Content-Security-Policy` allowing only your own domain, the API and needed fonts
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `X-Frame-Options: DENY` (or CSP `frame-ancestors 'none'`)
- Backend: Django's security middleware and `SECURE_*` settings.

## 10. HTTPS 🟢 V1

- HTTPS everywhere (Cloudflare and Render provide certificates).
- `SECURE_SSL_REDIRECT = True` behind the proxy (`SECURE_PROXY_SSL_HEADER`).
- `SECURE_HSTS_SECONDS` turned on once everything works on HTTPS.
- WebSockets use `wss://` only.

## 11. WebSocket Security 🟢 V1

- Wrap the Channels router with `AllowedHostsOriginValidator` and `AuthMiddlewareStack`.
- On connect: reject if not logged in or **not a member** of that room.
- WebSockets are **receive-only** for clients in V1. Picks and actions go through the normal API (which has the permission checks and rate limits). Ignore messages sent by clients.
- Only send room events to that room's group.
- Don't include private data (emails, balances of others) in broadcast events.

## 12. AI Security 🟢 V1

- API key only on the server, in an environment variable.
- **Prompt injection:** users can type things like "ignore your instructions." So:
  - Put user text in a clearly marked section of the prompt and tell the model to treat it as data.
  - Treat AI output as **untrusted**: validate the JSON shape and lengths before using it.
  - AI output is only a **suggestion** shown to the user, who edits and submits it like normal input (and it passes normal validation).
- **AI never decides results** or moves coins.
- **Coin checker fails safe:** error or timeout → `pending_review`, never auto-approve.
- **Daily limits per user** so nobody runs up the bill. Set a monthly spending limit in the AI provider's dashboard too.
- Don't send emails or other personal data to the AI. Send only what the feature needs.

### AI Coin Starter 🔵 V2
- AI output must pass the same coin design validation (size, palette).
- The coin check still runs on AI-made designs.
- Charge coins in the same transaction as recording the use.

## 13. Content Moderation 🟢 V1

- AI checker for coin designs, AI text moderation for public rooms.
- Report button for coin designs, reviewed in the admin.
- Flagged or reported-and-confirmed coins show the default coin.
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

- Collect only what's needed: username, email, login provider ID.
- Other users see only usernames and avatars, never emails.
- Write a **Privacy Policy** and **Terms of Service**, following the Philippines' **Data Privacy Act of 2012**. Consider a lawyer's review before a public launch.
- Let users **delete their account** (remove personal data, keep anonymized coin ledger rows if needed for history).
- Decide a **minimum age** in the Terms, and keep the site's content suitable for it.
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
- Coin designer only accepts grid sizes and palettes the owner owns (checked on the server).

## 21. If Something Goes Wrong 🟢 V1

1. **Stop the damage:** ban the account, disable the feature, or rotate the leaked key.
2. **Check the ledger and logs** to find what happened.
3. **Fix the bug** and add a test for it.
4. **Repair coins** with logged `admin_adjust` entries.
5. **Tell affected users** if their data or coins were affected.

## 22. Oinkcast Admin Security 🟢 V1

- **Server checks on every admin endpoint.** Hiding the admin link in React is not security.
- Admin endpoints return **404** to non-admins, so they don't reveal that the admin area exists.
- **2FA required** for all Oinkcast Admins and the Super Admin. Block admin endpoints until 2FA is set up.
- **Least privilege:** only the Super Admin adds or removes admins. Admins can't act on other admins or themselves (ban, demote, delete, adjust coins).
- **Audit log for everything:** every admin write creates an `AdminAuditLog` row in the same transaction. The log is append-only and can't be edited from the dashboard.
- **Reasons required** for bans, coin adjustments and deletions.
- **Coin adjustments:**
  - Only through `piggybank/services.py` as `admin_adjust` ledger entries.
  - Show the before and after balance and ask for confirmation.
  - Consider a maximum per adjustment (bigger fixes need the Super Admin).
  - Never used as prizes or favors (see PROJECT-PROTECTION.md).
- **System settings:**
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
- **Domain authentication** (DKIM, DMARC) so nobody can easily fake emails from oinkcast.com.
- **Links:**
  - Verification and reset links are **random, single-use and expire** (allauth handles this).
  - Reset links expire quickly (e.g. 1 hour).
  - Links point only to `https://oinkcast.com`.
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
- [ ] CSRF on, CORS limited to oinkcast.com, secure cookies
- [ ] One room permission helper used on every endpoint
- [ ] Coin transactions with row locks, balance CHECK, unique pick constraint
- [ ] Resolve, cancel and gift safe against running twice
- [ ] Max coins per pick and new-account limits
- [ ] Rate limits on login, picks, rooms, coin saves, reports, AI
- [ ] Ninja schemas with length and range limits
- [ ] Coin design validation (size, palette, transparent)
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
- [ ] Coin designer checks owned sizes and palettes
- [ ] AI coin starter output validated and checked
- [ ] Regular automatic backups
- [ ] Admin store management actions logged
- [ ] Money metrics visible only to admins

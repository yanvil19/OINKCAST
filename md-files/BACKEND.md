# Oinkcast: BACKEND 🐷⚙️

The Django server: API for React, live updates, coin safety, AI, moderation and admin.

**Version labels**
- 🟢 **V1**: part of version 1 (first launch)
- 🔵 **V2**: part of version 2
- ⚪ **Later**: after version 2

---

## 1. Tech Stack

| Part | Pick | Version |
|---|---|---|
| Framework | **Django** (Python) | 🟢 V1 |
| API for React | **Django Ninja** | 🟢 V1 |
| Login | **django-allauth (headless mode)**: Google, Discord, email | 🟢 V1 |
| Live updates | **Django Channels + channels-redis** | 🟢 V1 |
| Server | **Uvicorn** (ASGI) | 🟢 V1 |
| Static files | **WhiteNoise** | 🟢 V1 |
| CORS | **django-cors-headers** | 🟢 V1 |
| Emails | **Brevo** via **django-anymail** | 🟢 V1 |
| Admin | **Oinkcast Admin API** (Ninja) for the React dashboard + **Django Admin** (Super Admin backup) | 🟢 V1 |
| Two-factor login | **allauth MFA** (TOTP + recovery codes), required for admins | 🟢 V1 |
| Cache and rate limits | **Django cache on Redis** (same `REDIS_URL` as Channels) | 🟢 V1 |
| AI | **google-genai** Python SDK (Gemini API, Google AI Studio free tier), only in `apps/ai/client.py` | 🟢 V1 |
| Background jobs | **Celery + Redis** | 🔵 V2 (needs paid hosting) |
| Payments | **PayMongo** (API + webhooks) | 🔵 V2 |

## 2. Folder Structure

```
backend/
├── config/
│   ├── settings.py
│   ├── urls.py
│   ├── asgi.py             # HTTP + WebSocket routing
│   └── api.py              # main Ninja API, adds each app's router
├── apps/
│   ├── common/             # 🟢 V1 errors, rate limits, time helpers, pagination
│   ├── accounts/           # 🟢 V1 users, welcome step, usernames, account deletion
│   ├── piggybank/          # 🟢 V1 balances, daily gift, coin ledger
│   ├── rooms/              # 🟢 V1 rooms, members, mods, invite codes
│   ├── predictions/        # 🟢 V1 predictions, answers, picks, rewards
│   ├── minigames/          # 🟢 V1 minigame rounds and their games (pig_race/, pig_splash/, and pigs/ for both), see MINIGAMES.md
│   ├── cosmetics/          # 🟢 V1 pixel designs: frame sizes, palettes, templates, and the checks coins and frames share
│   ├── coins/              # 🟢 V1 room coins (a pixel design)
│   ├── frames/             # 🟢 V1 profile frames (a pixel design)
│   ├── moderation/         # 🟢 V1 reports, flagged content
│   ├── ai/                 # 🟢 V1 AI checker, moderation, helper
│   ├── realtime/           # 🟢 V1 WebSocket consumers, broadcast helpers
│   ├── adminpanel/         # 🟢 V1 Oinkcast Admin: users, metrics, settings, audit log
│   ├── sitesettings/       # 🟢 V1 SystemSettings model + cached getter
│   ├── store/              # 🔵 V2 store items, purchases
│   └── billing/            # 🔵 V2 room subscriptions, PayMongo
├── manage.py
└── requirements.txt
```

Each app has:
- `models.py`: database tables (see DATABASE.md)
- `api.py`: Ninja endpoints
- `schemas.py`: request and response shapes
- `services.py`: business logic (all coin movement lives here)
- `admin.py`: admin panel setup
- `tests.py`

## 3. Coin Safety Rules 🟢 V1

All coin changes go through `piggybank/services.py` and follow these rules:

1. Run inside `transaction.atomic()`.
2. Lock the user's piggy bank row with `select_for_update()` before reading the balance.
3. Never let the balance go below 0.
4. Write a **ledger entry** for every change (gift, pick, reward, refund, purchase).
5. Rewards and refunds for one prediction happen in **one transaction**, and only once (check status first).
6. **A pick locks the prediction row first**, then re-checks `status` and `locks_at` while holding the lock. Without this, a pick could be saved just after a cancel or resolve read the picks, and its coins would never come back.
7. **Lock order is always: prediction → room → piggy banks (sorted by user id).** Every service takes locks in this order, so two actions can never wait on each other forever (deadlock).
   Pixel designs have no coins, but the same idea: a room's coin locks room → design, a profile frame locks user → frame, and closing a report locks the reported user before the report (deleting an account locks the user, then empties the reports' copies of the frame).
8. Never call the AI or send email while holding row locks. Do slow work before or after the transaction.

### Reward formula 🟢 V1

Integer math only. Multiply before dividing:

```
share  = coins_put_in * other_pool // correct_pool
reward = coins_put_in + share
```

- Never write it as `coins_put_in / correct_pool * other_pool`. With decimals that is sometimes one coin short (7/10 × 700 gives 489, not 490).
- **Leftover coins** from rounding down (`other_pool - sum of all shares`) are given out one coin each, using the **largest remainder** method:
  - The remainder of a pick is `coins_put_in * other_pool % correct_pool`.
  - Picks with the biggest remainder get a leftover coin first.
  - Ties go to the bigger pick, then the earlier pick.
  - So the rewards always add up to the whole coin pool: no coins are created or lost.
- If **nobody picked the correct answer**, everyone is refunded. The prediction is still `resolved` with its correct answer, and the ledger reason is `refund`.
- If **only one answer** has picks, everyone is refunded the same way (there's no other pool to share).

## 4. API Endpoints

Our endpoints are under `/api/`. Auth uses session cookies from allauth, whose own endpoints are under `/_allauth/` (not `/api/`).

Every `/api/` endpoint needs a logged-in user who finished the welcome step, except `/health`, `/config`, `/landing`, `/me`, `/me/onboarding` and `/me/delete`. Others get `403` with code `onboarding_required`.

Every list is **paginated** (`apps/common/pagination.py`): `?page=` (from 1) and `page_size=` (20 unless given, at most 100). The answer has `items`, `count` (the whole list), `page`, `page_size` and `server_time`. A page past the end gives the **last page**, so a list that got shorter never looks empty.

### Site 🟢 V1
| Method | Path | What it does |
|---|---|---|
| GET | `/health` | "ok" (wake-up ping, no login needed) |
| GET | `/config` | Public settings: registration open, maintenance banner, minimum age, Terms version, and the limits forms need (timer min/max, max owned rooms, member limit, AI on/off). Also sets the CSRF cookie. No login needed. |

### Landing 🟢 V1
| Method | Path | What it does |
|---|---|---|
| GET | `/landing` | The landing page's live numbers, no login needed: `total_coins` (every piggy bank, deleted accounts left out), `players_online`, and `countries` (online players per country, only countries with someone online) |

- **Online** means `last_active_at` in the last 2 minutes (`ONLINE_WINDOW`), for active accounts that aren't deleted. `last_active_at` is saved at most once a minute: by `LastActiveMiddleware` on any request, and by `POST /me/presence` while a page is open.
- Players without a country count in `players_online` but not on the map. Only counts per country leave the server, never who is online.
- The numbers are counted at most once every **10 seconds** and kept in the cache (`landing:stats`), however many visitors are watching. The landing page asks every 10 seconds while it's showing.
- `apps/landing` only puts the numbers together: the counting lives in `accounts.services.count_online_players()` and `piggybank.services.total_coins_in_piggy_banks()`.

### Accounts 🟢 V1
| Method | Path | What it does |
|---|---|---|
| GET | `/me` | Current user, welcome-step status, balance, gift status, admin role, 2FA status, country, server time, `frame` (the one other players see) and `my_frame_design` (my newest one, with its review status) |
| POST | `/me/onboarding` | Welcome step: age confirmation, Terms acceptance, and the username and optional country for Google and Discord accounts (gives welcome coins the first time) |
| PATCH | `/me/username` | Change username (once every 30 days) |
| POST | `/me/presence` | "I'm here": the open app sends it every 45 seconds, so the landing page counts the player online (saves `last_active_at`, at most once a minute) |
| PUT | `/me/country` | Share my country for the landing page's world map (an ISO code from the list), or stop sharing it (`""`). A code not on the list gets `400 unknown_country` |
| POST | `/me/delete` | Delete my account (type your username, recent re-login required) |
| `/_allauth/...` | (allauth headless) | Login, logout, social login, sign-up, verify email, forgot and reset password, change password, change email, re-login, 2FA (emails sent through Brevo) |

### Piggy Bank 🟢 V1
| Method | Path | What it does |
|---|---|---|
| GET | `/piggybank` | Balance and next gift time |
| POST | `/piggybank/gift` | Collect the daily gift (amount from system settings, fails if not ready) |
| GET | `/piggybank/history` | Coin ledger (paginated) |

### Rooms 🟢 V1
| Method | Path | What it does |
|---|---|---|
| GET | `/rooms/mine` | Rooms I own or joined (paginated), with `owned_room_count`: how many I own on every page together |
| GET | `/rooms/public?search=` | Browse public rooms (paginated) |
| POST | `/rooms` | Create room (max 3 owned, limit 2–30 in V1) |
| GET | `/rooms/{id}` | Room details, my role, invite code (owner and mods only) |
| PATCH | `/rooms/{id}` | Edit name, visibility or member limit (owner) |
| DELETE | `/rooms/{id}` | Delete room (owner), cancels and refunds open predictions |
| GET | `/rooms/{id}/members` | Member list with roles and each member's `frame` (null = the default one) |
| POST | `/rooms/{id}/invite-code` | Make a new invite code (owner), old one stops working |
| POST | `/rooms/join/{code}` | Join by invite code |
| POST | `/rooms/{id}/join` | Join a public room |
| POST | `/rooms/{id}/leave` | Leave room (not the owner) |
| POST | `/rooms/{id}/mods/{user_id}` | Make mod (owner) |
| DELETE | `/rooms/{id}/mods/{user_id}` | Remove mod (owner) |

### Predictions 🟢 V1
| Method | Path | What it does |
|---|---|---|
| GET | `/rooms/{id}/predictions?state=active\|past&search=` | Active or past predictions (paginated), with my pick and server time. `search` (up to 200 characters) keeps the questions that contain it, in any letter case. Plays the room's due minigame rounds first |
| POST | `/rooms/{id}/predictions` | Create (owner or mod) |
| GET | `/predictions/{id}` | One prediction with my pick, for anyone who can see its room. The app asks for it when a result arrives for a prediction that isn't on screen |
| POST | `/predictions/{id}/picks` | Make a pick, or add coins to my pick |
| POST | `/predictions/{id}/lock` | Lock now, before the timer ends (owner or mod) |
| POST | `/predictions/{id}/resolve` | Pick correct answer (owner or mod), locks first if still open |
| POST | `/predictions/{id}/cancel` | Cancel and refund (owner or mod) |

Each prediction has `kind` (`question` or `minigame`) and `minigame` (the round: entrants with their traits, `is_played`), empty for questions.

### Minigames 🟢 V1
See MINIGAMES.md.

| Method | Path | What it does |
|---|---|---|
| GET | `/minigames` | Every minigame a mod can start: key, name, description, entrant limits |
| POST | `/rooms/{id}/minigames` | Start a round (owner or mod): `game`, `entrant_count`, `timer_seconds`. Returns the new prediction. Shares the `create_prediction` rate limit |
| GET | `/predictions/{id}/replay` | A played round's outcome (for the pig race: every pig's distance at each step, for the pig splash: every glass at each step) and the finished prediction for me. Anyone who can see the room. `minigame_not_played` before the round is played |

### Pixel designs 🟢 V1
| Method | Path | What it does |
|---|---|---|
| GET | `/me/drawing-kit` | What I may draw with: frame `sizes`, `palettes` (id, name, colors) and the free starter `templates` |
| PUT | `/rooms/{id}/coin` | Save the room's coin (owner): `size` and `pixels`. Runs the AI check. Until it's approved, the room keeps its last approved coin |
| PUT | `/me/frame` | Save my own profile frame, the same way. Until it's approved, players see my last approved frame |

### Moderation 🟢 V1
| Method | Path | What it does |
|---|---|---|
| POST | `/rooms/{id}/coin/report` | Report the coin the room shows (the report keeps a copy of it). `nothing_to_report` when that's the default coin |
| POST | `/rooms/{id}/members/{user_id}/frame/report` | Report the frame of someone in a room I can see, the same way. `member_not_found` when they aren't in it |

### AI 🟢 V1
| Method | Path | What it does |
|---|---|---|
| POST | `/ai/prediction-helper` | Rough idea → question, answers, rules |

### Store 🔵 V2
| Method | Path | What it does |
|---|---|---|
| GET | `/store/items` | Frame sizes and palettes with prices |
| POST | `/store/items/{id}/buy` | Buy with coins |
| GET | `/store/owned` | My owned items |

### Billing 🔵 V2
| Method | Path | What it does |
|---|---|---|
| POST | `/rooms/{id}/subscribe` | Start PayMongo checkout for a tier |
| POST | `/billing/webhook` | PayMongo payment events |
| POST | `/rooms/{id}/subscription/cancel` | Cancel subscription |

### AI Extras 🔵 V2
| Method | Path | What it does |
|---|---|---|
| POST | `/ai/coin-starter` | Description → pixel design (costs coins) |
| GET | `/ai/piggy-line?event=win` | Piggy commentary line |

### Oinkcast Admin 🟢 V1
All under `/api/admin/`. Admins only (Super Admin where noted). Every write is saved in the audit log.

Actions that need a reason use `POST .../delete` or `POST .../remove` with a JSON body, instead of `DELETE` (some proxies drop `DELETE` bodies).

| Method | Path | What it does |
|---|---|---|
| GET | `/admin/metrics/overview` | Metric cards (cached for a few minutes) |
| GET | `/admin/users?search=&filter=` | Search and list users (paginated). Filters: `banned`, `new`, `deleted` |
| GET | `/admin/users/{id}` | User details |
| POST | `/admin/users/{id}/ban` | Ban with reason |
| POST | `/admin/users/{id}/unban` | Unban with reason |
| POST | `/admin/users/{id}/adjust-coins` | Add or remove coins (reason required) |
| POST | `/admin/users/{id}/resend-verification` | Resend verification email |
| POST | `/admin/users/{id}/send-password-reset` | Send password reset email |
| POST | `/admin/users/{id}/reset-username` | Replace an offensive username (reason required) |
| POST | `/admin/users/{id}/delete` | Delete account (reason required, personal data removed) |
| GET | `/admin/reports?status=` | Reports list, coins and frames (`target`): the design as it was reported, where it is now (`design_state`: `shown`, `waiting`, `rejected`, `replaced`), and what's shown now. Frame reports say whose frame it is (`reported_user`) and in which room it was seen |
| POST | `/admin/reports/{id}/resolve` | Mark reviewed or dismissed |
| GET | `/admin/coin-designs/pending` | Coin designs waiting for review |
| POST | `/admin/coin-designs/{id}/approve` | Approve the design the admin saw (`pixels`): the room shows it. `409 design_changed` when the owner saved another one since |
| POST | `/admin/coin-designs/{id}/reject` | Reject the design the admin saw (`pixels`), waiting, shown or already replaced: a shown one leaves the room (default coin), and the room's later designs wait for an admin |
| GET | `/admin/frames/pending` | Profile frames waiting for review |
| POST | `/admin/frames/{id}/approve`, `/admin/frames/{id}/reject` | The same as for coins. A rejected shown frame becomes the default one, and the player's later frames wait for an admin |
| GET | `/admin/flagged-content?status=` | Text saved while the AI was unavailable |
| POST | `/admin/flagged-content/{id}/resolve` | Mark reviewed or dismissed |
| POST | `/admin/rooms/{id}/delete` | Delete room (reason required), cancels and refunds open predictions |
| POST | `/admin/predictions/{id}/cancel` | Cancel and refund (reason required) |
| POST | `/admin/predictions/{id}/remove` | Remove (reason required): cancel and refund if open, then hide it |
| GET | `/admin/settings` | Current system settings (every admin can view them) |
| PATCH | `/admin/settings` | Update system settings (Super Admin, login or "confirm it's you" in the last 5 minutes) |
| GET | `/admin/audit-log?admin=&action=&user=&from=&to=` | Admin action history (paginated) |
| GET | `/admin/admins` | List admins (Super Admin) |
| POST | `/admin/admins/{user_id}` | Make admin (Super Admin) |
| DELETE | `/admin/admins/{user_id}` | Remove admin (Super Admin) |

### Oinkcast Admin Extras 🔵 V2
| Method | Path | What it does |
|---|---|---|
| GET | `/admin/metrics/daily?from=&to=` | Daily snapshots for charts |
| GET | `/admin/metrics/money` | Paid rooms, revenue, failed payments |
| GET/POST/PATCH | `/admin/store/items` | Manage store items |
| GET | `/admin/rooms/{id}/subscription` | Subscription and payments |

## 5. Business Rules

### Accounts 🟢 V1
- **Email sign-up** (allauth `/_allauth/browser/v1/auth/signup`): email, **username** and password are required, the **country** is optional (`""` means not shared).
  - allauth's own username field (`ACCOUNT_SIGNUP_FIELDS`), checked by `OinkcastAccountAdapter.clean_username` with the same rules as below. A broken rule is a `400` with the code on the `username` field (`invalid_username`, `username_reserved`, `username_taken`).
  - The country comes from `SignupCountryForm` (`ACCOUNT_SIGNUP_FORM_CLASS`), with the same list as below (`unknown_country`).
  - The AI doesn't check the username yet: the account can't do anything, and nobody sees the name, until the welcome step, which checks it.
- **Welcome step** (`POST /me/onboarding`), for every new account including Google and Discord:
  - "I'm at least {minimum_age}" and "I agree to the Terms and Community Rules" are required.
  - The username is required only from accounts still on their placeholder (Google and Discord, `needs_username` in `/me`). Email sign-ups send none: the username they picked at sign-up is checked by the AI here. If it's flagged (`content_flagged`), the account goes back to a random placeholder, so the refused name isn't held and `needs_username` turns on (also after a page reload). The next try sends a new username and the country, like a Google or Discord account.
  - The country is optional (`""` means not shared) and must be on the list in `apps/accounts/countries.py` (the countries on the landing page's world map, made by `scripts/make_world_map.py`). It's only taken here from accounts that pick their username here: email sign-ups chose theirs on the sign-up form. Players change it later with `PUT /me/country`. It's never guessed from the IP address, and only the landing page's world map uses it.
  - Saves `age_confirmed_at`, `terms_accepted_at` and `terms_version`. No date of birth is stored.
  - Gives the welcome coins (system setting) the first time only, as a `welcome` ledger entry.
  - When the Terms change (`TERMS_VERSION` goes up), users accept again on their next visit. No new age check, no new coins.
- **Usernames:**
  - Email sign-ups pick theirs on the sign-up form. If two sign-ups take the same name at the same moment, the database's unique check refuses the second one, which gets the usual `username_taken` form error. Google and Discord accounts get a random placeholder like `piggy_k3m9qa` until the welcome step (never built from the email address or the provider's name). Nobody can pick a `piggy_` name, so the prefix tells the welcome step who still needs one.
  - 3–20 characters: letters, numbers and `_`. Unique, ignoring upper and lower case.
  - Reserved names are refused (`admin`, `oinkcast`, `mod`, `support`, `deleted`, `piggy`, ...).
  - Checked by AI text moderation (section 7).
  - Can be changed once every **30 days**. After an admin resets a username, the user can choose a new one right away.
- **Google and Discord logins with an email that's already registered:**
  - Connected to the existing account only if the provider says the email is verified **and** the existing account's email is verified.
  - Otherwise refused with "This email already has an Oinkcast account. Log in with your email and password."
  - This stops someone from registering a victim's email first and taking over the account when the victim later uses Google.
- **Only the login ID is kept from Google and Discord:** allauth saves the whole profile they send (`SocialAccount.extra_data`, with the real name) on every login, so a `pre_save` signal (`apps/accounts/signals.py`) empties it first. The avatar is copied to `User.avatar_url` at sign-up, before that. Migration `accounts.0004` emptied the profiles saved before.
- **Bans:** `is_banned` with a reason, and `is_active` is turned off, which ends every session (including WebSockets) right away. Unban turns both back.
- **Deleting an account** (`POST /me/delete` or an admin): personal data is removed, but the account row stays so coin history and the audit log still add up.
  - Needs a recent re-login (allauth re-authentication, 5 minutes) and typing the username.
  - Username becomes `deleted_<id>`. Email, avatar, **profile frame**, password, social logins, email addresses, 2FA and sessions are removed. `is_active` off, `deleted_at` set. Reports about the frame keep their reason and decision, but lose their copy of the drawing.
  - **Rooms they own** are deleted, and their open predictions are cancelled and refunded.
  - **Memberships** in other rooms are removed, which frees those room spots.
  - **Their picks stay** so other people's coin pools don't change. Rewards for those picks go to the closed piggy bank, which is left out of "coins in circulation".
  - Reports they sent, `CoinLedger` and `AdminAuditLog` rows stay, pointing at the anonymized account.
  - Oinkcast Admins can't delete their own account until the Super Admin removes their admin role. The Super Admin can't delete their own account in the app.

### Rooms 🟢 V1
- Max **3 owned rooms** per account (system setting). Room creation locks the user's row, so two requests at once can't make a 4th room.
- Member limit **2–30** (free tier, system setting). Joining locks the room row and checks `member_count` inside the lock, so two people can't take the last spot at once.
- Invite codes look like `BUNNY-7KQ2MX`: a cute word plus 6 random characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no look-alike characters). Too many to guess, and joining by code is rate limited.
- The owner can make a new invite code. The old one stops working.
- Only the owner can add or remove mods.
- **Ownership** is the membership with role `owner` (one per room, enforced by the database).
- **The owner can't leave.** They delete the room instead (`owner_cannot_leave`).
- **Deleting a room** (owner, admin, or account deletion): sets `deleted_at`, cancels and refunds every open prediction (`cancel_reason = room_deleted`), all in one transaction, then sends `room_deleted`.
- If an admin lowers the free member limit, nobody is removed. Rooms over the new limit just can't take new members.

### Predictions 🟢 V1
- Only owner or mods create, lock, resolve and cancel. A minigame round can't be resolved by hand (`result_from_minigame`): playing it gives the result.
- Everyone, including owner and mods, can pick.
- 2 to 10 answers. Timer between the min and max in system settings (default 30 seconds to 7 days).
- Picks rejected if `now >= locks_at` (server time).
- One answer per user per prediction. Predicting again adds to the same answer.
- **Coins per pick** limit is the **total** a user has on one prediction (first pick plus top-ups), so it can't be dodged with many small picks:
  - `max_coins_per_pick` (default 1,000)
  - `new_account_max_coins_per_pick` (default 50) for accounts younger than `new_account_days` (default 3)
- **Lock now** (`POST /predictions/{id}/lock`): sets `locks_at` to now and sends `prediction_locked`.
- **Resolving before the timer ends** locks the prediction first, in the same transaction.
- Resolve and cancel only work once.
- **Forgotten predictions:** an open prediction still unresolved `overdue_refund_days` (default 7) after `locks_at` is cancelled and refunded with `cancel_reason = overdue`. V1 has no background jobs, so this runs:
  - when anyone loads that room's predictions
  - when someone with a pick in it loads `/me` or `/piggybank`
  - with `python manage.py refund_overdue_predictions` (manual, or an outside cron)
  - 🔵 V2: daily Celery beat job
- **Admin remove:** cancels and refunds the prediction if it's still open, then hides it (`removed_at`) and sends `prediction_removed`. Rewards already given out stay.

### Minigames 🟢 V1
Full rules in MINIGAMES.md section 2.
- A minigame round is a prediction of kind `minigame` with a `MinigameRound` next to it. Its entrants are the answers, and picks, coin pool, rewards and refunds are the normal prediction ones. Minigames never make coins.
- Owner or mods start a round (game, number of entrants, timer within the prediction timer limits). The lineup is made before any row lock.
- **Playing:** a round whose picks closed is played the next time someone looks. V1 has no background jobs, so this runs:
  - when anyone loads that room's predictions
  - when someone with a pick in it loads `/me` or `/piggybank`
  - with `python manage.py play_due_minigames` (manual, or an outside cron)
  - 🔵 V2: a Celery job right at lock time
- Due rounds are played **before** forgotten predictions are refunded.
- Playing locks the prediction, then the room (section 3 order), checks the round isn't played yet, makes the seed with `secrets`, plays, saves seed and outcome, and resolves with `resolved_by` empty, all in one transaction. A round is played once.
- A cancelled or removed round is never played.

### Daily Gift 🟢 V1
- Amount from system settings (default **50 coins**), available when `now >= last_gift_at + 24 hours`.

### Time Zone 🟢 V1
- Times are stored in UTC (`USE_TZ = True`) and shown in each user's local time by the frontend.
- **"Today"** means a calendar day in **Asia/Manila** (`TIME_ZONE = "Asia/Manila"`): AI daily limits and "today" metrics.
- The email limit counts the **last 24 hours** instead, so it stays under Brevo's daily limit whatever time zone Brevo resets in.

### System Settings 🟢 V1
- Limits and amounts are read from `SystemSettings` (see DATABASE.md), never hard-coded in features.
- Use one cached getter, `get_system_settings()`, kept in the shared Redis cache for 60 seconds and cleared when the Super Admin saves changes.
- Defaults are listed in DATABASE.md section 10.
- **Maintenance mode:** the site stays readable, but picks, gifts, room creation and new predictions are paused with a friendly banner. Resolving and cancelling still work, so coins don't get stuck.
- **Registration closed:** new sign-ups are blocked (email, Google and Discord), existing users can still log in.

### Oinkcast Admin 🟢 V1
- Roles: **Oinkcast Admin** (`is_staff`) and **Super Admin** (`is_superuser`, you).
- Admin endpoints need **2FA**: the user must have an authenticator app set up, and this session must have logged in with it. Otherwise `403 admin_2fa_required`. Non-admins get `404`.
- Only the Super Admin can add or remove admins.
- Admins can't ban, demote, delete, reset the username of, or adjust coins for themselves, other admins, or the Super Admin.
- **Coin adjustments** go through `piggybank/services.py` as `admin_adjust` ledger entries with a required reason. Only for fixing mistakes, never as prizes (see PROJECT-PROTECTION.md). At most **10,000 coins** per adjustment for Oinkcast Admins; bigger fixes need the Super Admin.
- Every admin write action creates an `AdminAuditLog` row in the same transaction.

### Paid Tiers 🔵 V2
- Free up to 30, tier 1 up to 100, tier 2 up to 500.
- If the subscription ends, nobody is kicked; joining is blocked while members > 30.
- Real money never buys coins.

### Store 🔵 V2
- Anyone can buy, purchases are account-wide.
- First coin design free, redesign costs coins.
- An owned frame size or palette works for the player's profile frame and for the coins of every room they own: `drawing_kit_of(user)` (section 7) adds what they own. A drawing made with an item stays as it is even if the item is later taken off the store.

## 6. Live Updates (Channels) 🟢 V1

- WebSocket route: `/ws/rooms/<room_id>/`
- Wrapped in `OriginValidator(..., [FRONTEND_URL])` and `AuthMiddlewareStack`. Not `AllowedHostsOriginValidator`: that compares the browser's origin (`oinkcast.com`) with `ALLOWED_HOSTS` (`api.oinkcast.com`) and would reject every connection.
- On connect: check the user is logged in, finished the welcome step, and is a member, then add them to group `room_<room_id>`.
- After a pick, lock, resolve or cancel, the service sends an event to the group **after the database transaction commits** (`transaction.on_commit`).
- Events: `prediction_created`, `pick_made` (new totals), `prediction_locked`, `prediction_resolved`, `prediction_cancelled`, `prediction_removed`, `member_joined`, `member_left`, `room_updated`, `room_deleted`.
- `prediction_resolved` says the prediction's `kind`: for `minigame` the app plays the replay before showing my result.
- Every event includes `server_time`, so the browser can correct its clock.
- **Locking needs no event at the timer's end.** The browser shows "Locked" when its corrected clock passes `locks_at`, and the server rejects late picks anyway. `prediction_locked` is only sent for "lock now".
- Events never include emails, balances or other private data.

## 7. AI Integration

### V1 Features 🟢 V1
- **Pixel design checker:** for room coins and profile frames. Draws the design as a PNG (each pixel scaled up 32×, the design twice: on cream, and on the dark theme's Page, because a White or Ink drawing hides on one of them) and sends it to a Gemini model (every model in `AI_MODELS` can read images).
- **Text moderation:** checks usernames (everyone), and room names, questions, answers and result rules in public rooms.
- **Prediction helper:** returns JSON `{question, answers, rules}`.

### What happens with each result 🟢 V1

| Check | Allowed | Flagged | AI off, error or timeout |
|---|---|---|---|
| Pixel design (coin or frame) | `approved`, or `pending_review` when an admin rejected a design of this owner before | `pending_review` + reason | `pending_review` (never auto-approve) |
| Text | Saved | Refused: `content_flagged`, "Piggy thinks this might break the Community Rules. Try rewording it?" | Saved, and a `FlaggedContent` row is added to the admin review queue |
| Prediction helper | Suggestion shown | n/a | `ai_unavailable` error, the form still works by hand |

- While a design is `pending_review` (or `rejected`), everyone sees the last approved one, or the default one. Saving the design that's already shown is always `approved`: there's nothing new to check.
- When an admin turns **AI features off**, the helper returns `ai_disabled`, and design checks and text moderation act as "AI off" in the table above.
- When a private room becomes public, its name is checked. Old predictions are not re-checked.

### Pixel designs: one set of rules 🟢 V1

Room coins and profile frames are drawn, checked, shown and reviewed the same way. The rules are written once, in `apps/cosmetics/services.py`. `coins/services.py` and `frames/services.py` only say who may save (the room's owner, or the player themselves), lock the rows, and tell people about the change.

- **What a player draws with:** `drawing_kit_of(user)` gives their frame sizes and palettes. V1: the free 8×8 frame and the default palette, for everyone. It's **the one place the store plugs into** (🔵 V2): the designers show what's in the kit, and every save is checked against it.
- **Any size and any palette already work** everywhere else: a design is saved with its size and its colors, so the checks, the AI picture, the icons and the admin review never assume 8×8 or the default palette. Sizes go from 6 to 16 (`catalog.py`): 6 for coins drawn before frames were 8×8, 16 because it still fits the smallest icon.
- **A new kind of drawing** (another cosmetic later) is a new app with a `PixelDesign` model and its own "who may save" service. Checking, showing and reviewing come from `apps/cosmetics/`.
- A coin drawn at 6×6 stays as it is until its owner edits it. The designer opens it in the middle of an 8×8 frame.

### V1 Rules 🟢 V1
- AI is only called from the server. The API key lives in environment variables.
- Only `apps/ai/client.py` talks to the AI provider. Everything else calls `apps/ai/services.py`.
- Uses the **free Gemini models** from Google AI Studio. `AI_MODELS` lists them in the order they're tried, each with its free tier limits: requests per minute, tokens per minute and requests per day (`backend/.env.example` has the list and the format). The fast Flash-Lite models with the highest limits come first.
- **When a model can't answer, the next one is asked** (`apps/ai/model_limits.py` keeps the counts in the shared cache):
  - A model at one of its limits by our own count is skipped. Daily counts start again at midnight Pacific time, when Google resets its daily limits.
  - When Google says a model is at a limit (429), the model rests until the minute is over, or until midnight Pacific time for a daily limit.
  - A missing model (404) rests for an hour. One that errors or times out rests for a minute.
  - A refused API key (401, 403) stops at once: every model uses the same key.
  - A refusal, a cut-off answer or broken JSON is not sent to another model: it counts as "AI error" in the table above.
- Each model gets a **timeout** of 10 seconds (`AI_TIMEOUT_SECONDS`), and one question at most 15 seconds across every model it tries (`AI_TOTAL_TIMEOUT_SECONDS`). The SDK never retries by itself.
- Calls run before or after database transactions, never inside them.
- Gemini 2.5 models get a thinking budget, newer models a thinking level: low for checks, medium for the prediction helper.
- **Every AI call is counted** in `AIUsage` (per user, per feature, per Manila day): `prediction_helper`, `coin_check`, `frame_check`, `text_moderation`. The daily limit applies to `prediction_helper`; the others are limited by the rate limits of the actions that trigger them.
- No Celery in V1 (free hosting), AI runs inside the request.
- AI never decides prediction results.

### V2 Features 🔵 V2
- **AI coin starter:** returns a grid of colors as JSON, costs coins.
- **Piggy commentary:** short lines, or picked from a pre-generated set.
- Move slower AI tasks to **Celery** once on paid hosting.

### Later ⚪
- Weekly room recaps (scheduled Celery task).

## 8. Admin Panel 🟢 V1

The main admin tool is the **Oinkcast Admin dashboard** (React + `/api/admin/` endpoints above).

**Django Admin** stays as a backup for the **Super Admin only** (deep data checks and fixes):
- Lives at a secret path from `DJANGO_ADMIN_PATH`, not `/admin/`.
- **Has no login form of its own**, because Django's admin login would skip 2FA. The Super Admin logs in on the frontend (with 2FA), then opens the admin path with that session. The site only lets in `is_superuser` sessions that logged in with 2FA, and sends everyone else to the frontend login.
- Pages for:
  - Users and balances (read-only balance, change only through a logged admin adjustment)
  - Rooms and members
  - Predictions (with admin cancel and refund action)
  - Coin designs and profile frames (reject action only: the lists have no pictures, and approving a design means seeing it, so that happens in the dashboard)
  - Reports and text waiting for review
  - AI usage, email log
- `CoinLedger` and `AdminAuditLog` are **read-only** there too: no edit or delete.

🔵 V2 adds: store items, purchases, subscriptions, payments.

### Metrics 🟢 V1
- Calculated with database queries and cached (shared Redis cache) for 5 minutes, so the dashboard stays fast.
- Active users use `User.last_active_at` (updated at most once a minute per user to save writes, indexed). The landing page uses it too, for players online now.
- "Coins in circulation" leaves out deleted accounts.
- Emails sent come from the `EmailLog` table (last 24 hours, matching the email guard).

### Metrics Snapshots 🔵 V2
- A Celery beat job saves one `DailyMetrics` row per day for charts.

## 9. Settings and Environment Variables 🟢 V1

| Name | What it is |
|---|---|
| `SECRET_KEY` | Django secret |
| `DEBUG` | `False` in production |
| `ALLOWED_HOSTS` | `api.oinkcast.com,...` |
| `DATABASE_URL` | Neon connection string (local: leave empty for SQLite) |
| `REDIS_URL` | Render Key Value internal URL, for Channels and the cache (local: leave empty for in-memory) |
| `FRONTEND_URL` | `https://oinkcast.com` (also the only allowed WebSocket origin) |
| `COOKIE_DOMAIN` | `.oinkcast.com` in production, empty locally |
| `CLIENT_IP_HEADER` | `CF-Connecting-IP` on Render, empty locally: where the visitor's real IP address is (SECURITY.md section 7) |
| `RENDER_EXTERNAL_HOSTNAME` | Set by Render itself. Added to `ALLOWED_HOSTS`, because Render's health check uses that address |
| `DJANGO_ADMIN_PATH` | Secret path for Django Admin, e.g. `backstage-7f3k2/` |
| `AI_API_KEY` | Google AI Studio API key, from a project without billing so it stays on the free tier (empty = AI acts as unavailable) |
| `AI_MODELS` | The free Gemini models to try, in order, with their limits, e.g. `gemini-3.5-flash-lite rpm=15 tpm=250000 rpd=500`, one per line or comma-separated (empty = AI acts as unavailable; a typo stops the server at startup) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_SECRET` | Google login |
| `DISCORD_CLIENT_ID` / `DISCORD_SECRET` | Discord login |
| `BREVO_API_KEY` | Brevo API key for sending emails |
| `DEFAULT_FROM_EMAIL` | `Oinkcast <no-reply@oinkcast.com>` |
| `BREVO_DAILY_LIMIT` | `300` (free plan) |
| `PAYMONGO_SECRET_KEY` / `PAYMONGO_WEBHOOK_SECRET` | 🔵 V2 payments |

Cookie and CORS settings are in HOSTING.md. `python manage.py check --deploy` fails when production misses `DATABASE_URL`, `REDIS_URL`, an `https://` `FRONTEND_URL`, `COOKIE_DOMAIN`, `CLIENT_IP_HEADER` or `BREVO_API_KEY`; the build on the host runs it (HOSTING.md section 4).

## 10. Testing 🟢 V1

Must-have tests before launch:
- Gift can't be collected twice in 24 hours
- Picks can't exceed balance, even with two requests at the same time
- Picks after lock are rejected
- A pick that arrives while a prediction is being cancelled is either refunded or rejected, never lost
- Reward totals equal the coin pool exactly, and each reward matches integer math (e.g. 7 of 10 with 700 other coins → 490)
- Leftover coins follow the largest remainder rule with its tie-breaks
- Refund returns every coin
- Resolve and cancel can't run twice
- Non-mods can't create, lock, resolve or cancel
- The per-pick limit counts top-ups, and new accounts get the lower limit
- 4th owned room is rejected, even with two requests at once
- A full room rejects the next member, even with two joins at once
- The owner can't leave; deleting a room refunds its open predictions
- Forgotten predictions are refunded after the overdue days
- API endpoints refuse users who haven't finished the welcome step
- Usernames: rules, reserved names, case-insensitive uniqueness, 30-day change limit
- Deleting an account removes personal data, deletes owned rooms with refunds, keeps picks and ledger
- Google/Discord login with a taken email only connects when both emails are verified
- Non-admins get 404 on every `/api/admin/` endpoint; admins without a 2FA session get 403
- An admin can't approve a coin or frame they haven't seen, and a rejected one needs an admin again however it's saved
- A design can only use the frame sizes and palettes its player has
- A frame that waits or was rejected is never sent to other players, and an account deletion removes the frame and the reports' copies of it
- Admins can't change other admins or the Super Admin
- Coin adjustments need a reason and create ledger + audit log rows
- Settings changes are logged and take effect
- Only the Super Admin can change settings; other admins can view them (`403 super_admin_required`)
- WebSocket connections from other origins, non-members and logged-out users are rejected
- Forgot password gives the same response for existing and unknown emails
- Email change only applies after the new email is verified
- No emails are sent once 300 were sent in the last 24 hours

## 11. Emails (Brevo) 🟢 V1

### Setup
- Package: **django-anymail** with the Brevo backend.
```python
# Django 6.1 uses MAILERS (EMAIL_BACKEND is deprecated).
MAILERS = {
    "default": {
        "BACKEND": "anymail.backends.brevo.EmailBackend",
        "OPTIONS": {"api_key": os.environ["BREVO_API_KEY"]},
    }
}
DEFAULT_FROM_EMAIL = os.environ["DEFAULT_FROM_EMAIL"]
```
- django-allauth sends its emails through Django's email system, so Brevo is used automatically.
- Local development: use Django's console email backend (emails print in the terminal), not Brevo.

### Emails in V1
| Email | When | Notes |
|---|---|---|
| Verify email | After sign-up with email | Link expires (e.g. 3 days) |
| Reset password | Forgot password | Link expires (e.g. 1 hour), single use |
| Password changed | After change or reset | "If this wasn't you, reset your password" |
| Confirm new email | Change email | Email changes only after confirming |
| Email changed notice | After email change | Sent to the **old** email |

### allauth settings (main ones)
- `ACCOUNT_EMAIL_VERIFICATION = "mandatory"` for email accounts
- `ACCOUNT_EMAIL_NOTIFICATIONS = True` (password changed, email changed notices)
- `ACCOUNT_CHANGE_EMAIL = True` (one email per account, verified before switching)
- `ACCOUNT_PREVENT_ENUMERATION = True` (don't reveal if an email exists)
- Rate limits on sending emails (allauth `ACCOUNT_RATE_LIMITS`)
- `PASSWORD_RESET_TIMEOUT = 3600` (1 hour). allauth's reset links use this Django setting, whose default is 3 days.
- `ACCOUNT_EMAIL_CONFIRMATION_EXPIRE_DAYS = 3`

### Templates
- Override allauth templates in `templates/account/email/` with Oinkcast-styled HTML + plain text versions (see STYLES.md).
- Links point to the frontend pages (`/verify-email/:key`, `/reset-password/:key`).

### Daily limit (300 on the free plan)
- Every sent email writes an `EmailLog` row (type, status, time). No email body or personal content stored.
- Before sending, count the emails sent in the **last 24 hours** and compare with `BREVO_DAILY_LIMIT`.
- If the limit is reached:
  - A middleware stops the allauth requests that would send an email (sign-up, resend verification, forgot password, change email) with `503` and code `email_limit_reached`, so the frontend can show *"Piggy's mailbag is full for today"*.
  - Any other email is not sent and is logged as `skipped_limit`.
- Admin metrics show **emails sent in the last 24 hours / 300**.
- Sending happens in the request in V1 (no Celery). 🔵 V2: send through Celery with retries.

### V2 Emails 🔵 V2
- Subscription started, payment failed, subscription ended.

## 12. Cache and Rate Limits 🟢 V1

- Django's cache uses **Redis** (`REDIS_URL`, key prefix `cache`), shared by every server process. Never keep shared state in one process's memory.
- Used for:
  - `get_system_settings()` (60 seconds, cleared on save)
  - admin metrics (5 minutes)
  - the landing page's numbers (10 seconds)
  - rate limits (`apps/common/rate_limits.py`, a simple counter per time window)
  - each AI model's requests and tokens per minute, requests per Google day, and rests (`apps/ai/model_limits.py`)
- Local development without Redis uses Django's in-memory cache and channel layer. That only works with one server process, which is fine on a laptop.
- The free Key Value is wiped on restart. That's fine: everything in the cache can be rebuilt, and coins and picks are never stored in Redis.

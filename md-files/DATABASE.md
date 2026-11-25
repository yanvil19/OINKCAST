# Oinkcast: DATABASE 🐷🗄️

PostgreSQL tables (Django models) for Oinkcast. Hosted on **Neon** (see HOSTING.md).

**Version labels**
- 🟢 **V1**: part of version 1 (first launch)
- 🔵 **V2**: part of version 2
- ⚪ **Later**: after version 2

---

## 1. Overview

```
User ─┬─ PiggyBank ── CoinLedger
      ├─ RoomMembership ── Room ─┬─ CoinDesign
      │   (role: owner,          ├─ Prediction ─┬─ Answer
      │    mod, member)          │              ├─ Pick
      │                          │              └─ MinigameRound (minigames only)
      │                          └─ RoomSubscription 🔵
      ├─ Report
      ├─ FlaggedContent
      ├─ AIUsage
      ├─ EmailLog
      ├─ AdminAuditLog (as admin)
      └─ OwnedItem 🔵 ── StoreItem 🔵

SystemSettings (one row)      CoinTemplate      DailyMetrics 🔵 (one row per day)
```

**Golden rules**
- Coin balances only change through the service layer, and every change writes a `CoinLedger` row.
- Coins and picks are stored only in PostgreSQL, never in Redis.
- Use database constraints so bad data can't be saved even if code has a bug.
- **Users are never hard-deleted.** Deleting an account anonymizes the row (see BACKEND.md section 5, "Accounts"). Foreign keys to `User` from coin and audit tables use `PROTECT`, so a hard delete fails loudly.
- `CoinLedger` and `AdminAuditLog` are **append-only**: never edited or deleted, also not from Django Admin.

---

## 2. Accounts 🟢 V1

### User
A **custom user model** (`accounts.User`, extends Django's `AbstractUser`), set up from day one. The fields below don't exist on Django's built-in user, and switching later is painful.

| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| username | text | Shown in rooms. **Unique ignoring case** (`UNIQUE (lower(username))`). Email sign-ups pick it on the sign-up form; Google and Discord accounts (and email sign-ups whose name the AI refused) have the placeholder `piggy_xxxxxx` until the welcome step |
| email | text | Empty for some social accounts and deleted accounts. **Unique ignoring case when not empty** |
| avatar_url | text, nullable | From Google or Discord |
| date_joined | timestamp | Used for anti-cheat limits |
| is_active | bool | Turned off for banned and deleted accounts (ends their sessions) |
| is_banned | bool | default false |
| banned_reason | text, nullable | Set by an admin |
| last_active_at | timestamp, nullable | Updated at most once a minute, for active-user metrics and the players online on the landing page (online = the last 2 minutes). **Indexed** |
| country | text(2) | Optional, chosen by the player at sign-up, in the welcome step or in account settings: an ISO code like `PH` from `apps/accounts/countries.py`, or empty. Only lights up a pixel of that country on the landing page's world map while they're online. Never guessed from the IP address or a Google/Discord account. Emptied when the account is deleted |
| age_confirmed_at | timestamp, nullable | When they confirmed the minimum age in the welcome step |
| terms_accepted_at | timestamp, nullable | When they accepted the Terms and Community Rules |
| terms_version | text | Which Terms version they accepted, e.g. `2026-11-23` |
| username_changed_at | timestamp, nullable | For the 30-day username change limit |
| deleted_at | timestamp, nullable | Set when the account is deleted (anonymized) |
| is_staff | bool | **Oinkcast Admin** |
| is_superuser | bool | **Super Admin** (you) |

The welcome step is done when `age_confirmed_at` is set and `terms_version` is the current one.

Social login accounts, email addresses (verified or not), email confirmations and 2FA authenticators are stored by django-allauth's own tables.

## 3. Piggy Bank 🟢 V1

### PiggyBank
| Field | Type | Notes |
|---|---|---|
| user | FK User, unique | One per user |
| balance | integer | **CHECK balance >= 0** |
| last_gift_at | timestamp, nullable | For the daily gift |
| updated_at | timestamp | |

### CoinLedger
Every coin movement, for history and debugging.

| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| user | FK User | |
| amount | integer | + for coins in, - for coins out |
| reason | enum | `welcome`, `daily_gift`, `pick`, `reward`, `refund`, `admin_adjust` (reason text + admin required); 🔵 V2: `store_purchase`, `coin_redesign`, `ai_coin_starter` |
| prediction | FK Prediction, nullable | |
| balance_after | integer | **CHECK balance_after >= 0** |
| admin | FK User, nullable | Set for `admin_adjust` |
| note | text | Required for `admin_adjust` |
| created_at | timestamp | |

Index: `(user, created_at)`.
Constraint: **CHECK** `reason <> 'admin_adjust' OR (admin IS NOT NULL AND note <> '')`.

## 4. Rooms 🟢 V1

### Room
| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| name | text | Max 40 characters |
| visibility | enum | `private`, `public` |
| invite_code | text, unique | e.g. `BUNNY-7KQ2MX` (word + 6 random characters), can be replaced by the owner |
| member_limit | integer | **CHECK 2–500** (sanity range for every tier). The tier's real limit (2–30 in V1, from system settings) is checked in the service |
| member_count | integer | **CHECK >= 0**. Kept in sync (inside the room row lock) for quick "full" checks |
| tier | enum | `free` in V1; 🔵 V2: `tier1`, `tier2` |
| created_at | timestamp | |
| deleted_at | timestamp, nullable | Soft delete |

The owner is not stored on `Room`. It's the membership with role `owner` (see below), so there's only one place to look.

Index: `(visibility, deleted_at, created_at)` for browsing public rooms.

### RoomMembership
| Field | Type | Notes |
|---|---|---|
| room | FK Room | |
| user | FK User | |
| role | enum | `owner`, `mod`, `member`. **The only record of who owns a room** |
| joined_at | timestamp | |

Constraints: **unique (room, user)**, and **unique (room) where role = 'owner'** (one owner per room).
Max 3 owned rooms per user is checked in the service (inside a lock on the user's row).

## 5. Coin Designs 🟢 V1

### CoinDesign
| Field | Type | Notes |
|---|---|---|
| room | FK Room, unique | One active design per room |
| size | integer | `6` in V1; 🔵 V2: `8`, `12`, `16` |
| pixels | JSON | List of `size × size` colors, `null` = transparent |
| palette | text | `default` in V1; 🔵 V2: owned palette id |
| status | enum | `approved`, `pending_review`, `rejected` |
| ai_flag_reason | text, nullable | From AI checker |
| updated_at | timestamp | |
| redesign_count | integer | 🔵 V2 for redesign cost |

When status isn't `approved`, the app shows the default coin.

### CoinTemplate
| Field | Type | Notes |
|---|---|---|
| id | PK | |
| name | text | Heart, star, cat face |
| size | integer | |
| pixels | JSON | |

## 6. Predictions 🟢 V1

### Prediction
| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| room | FK Room | |
| created_by | FK User | Owner or mod |
| kind | enum | `question` (a mod gives the result) or `minigame` (playing the round gives it, MINIGAMES.md). Default `question` |
| question | text | Max 200 characters |
| rules | text | Max 500 characters, may be empty. From AI helper or typed by mod |
| status | enum | `open`, `resolved`, `cancelled` ("locked" = open and past `locks_at`) |
| locks_at | timestamp | Server rejects picks after this. "Lock now" sets it to the current time |
| correct_answer | FK Answer, nullable | |
| resolved_by | FK User, nullable | Empty when a minigame gave the result |
| resolved_at | timestamp, nullable | |
| cancelled_by | FK User, nullable | Empty for automatic refunds |
| cancelled_at | timestamp, nullable | |
| cancel_reason | enum, nullable | `mod`, `admin`, `overdue`, `room_deleted` |
| removed_at | timestamp, nullable | Set when an admin removes it; hidden everywhere after that |
| created_at | timestamp | |

Index: `(room, status, created_at)`, `(status, locks_at)` for finding forgotten predictions.

### Answer
| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| prediction | FK Prediction | |
| text | text | Max 60 characters |
| order | integer | Display order, **unique per prediction** |
| total_coins | integer | Running total, updated with each pick. **CHECK >= 0** |
| picker_count | integer | Running count. **CHECK >= 0** |

2 to 10 answers per prediction (checked in service).

### Pick
| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| prediction | FK Prediction | |
| answer | FK Answer | |
| user | FK User | |
| amount | integer | **CHECK amount > 0**. Total coins on this pick, including top-ups |
| reward | integer, nullable | Set when resolved or refunded. **CHECK reward >= 0** |
| created_at / updated_at | timestamp | |

Constraint: **unique (prediction, user)**, so one answer per user. Predicting again adds to `amount`.

### MinigameRound
One per prediction of kind `minigame` (MINIGAMES.md section 2).

| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| prediction | OneToOne Prediction | `PROTECT` |
| game | varchar(30) | The minigame's key, e.g. `pig_race` or `pig_splash` |
| entrants | JSON | One per answer, in answer order. The pig race and the pig splash save each pig's gene code |
| seed | varchar(64) | Empty until played. Made with `secrets` when the round is played |
| outcome | JSON, nullable | What happened, for the replay. Empty until played |
| played_at | timestamp, nullable | |
| created_at | timestamp | |

Index: `played_at`. Constraint: a played round has a seed and an outcome.

## 7. Moderation 🟢 V1

### Report
| Field | Type | Notes |
|---|---|---|
| id | PK | |
| reporter | FK User | |
| room | FK Room | |
| target | enum | `coin_design` (later: `room_name`, `prediction`) |
| reason | enum | `inappropriate`, `hateful`, `sexual`, `other` |
| details | text | Optional, max 300 characters |
| status | enum | `open`, `reviewed`, `dismissed` |
| reviewed_by | FK User, nullable | |
| reviewed_at | timestamp, nullable | |
| created_at | timestamp | |

Constraint: unique (reporter, room, target) while open (`WHERE status = 'open'`), to stop spam reports.

### FlaggedContent
Text that was saved while AI moderation was off or not answering, waiting for an admin to look at it.

| Field | Type | Notes |
|---|---|---|
| id | PK | |
| kind | enum | `username`, `room_name`, `prediction` |
| author | FK User | Who wrote it |
| room | FK Room, nullable | |
| prediction | FK Prediction, nullable | |
| text | text | Copy of the text when it was saved |
| reason | enum | `ai_unavailable` |
| status | enum | `open`, `reviewed`, `dismissed` |
| reviewed_by | FK User, nullable | |
| reviewed_at | timestamp, nullable | |
| created_at | timestamp | |

Index: `(status, created_at)`.

## 8. AI Usage 🟢 V1

### AIUsage
| Field | Type | Notes |
|---|---|---|
| user | FK User | Who used it, or whose action triggered it |
| feature | enum | `prediction_helper`, `coin_check`, `text_moderation`; 🔵 V2: `coin_starter` |
| date | date | A calendar day in Asia/Manila |
| count | integer | Every call is counted. Only `prediction_helper` has a daily limit in V1 |

Constraint: unique (user, feature, date). The row is locked (`select_for_update`) while checking and adding to `count`, so two requests at once can't go past the limit.

## 9. Emails 🟢 V1

### EmailLog
Tracks emails sent through Brevo (for the 300/day limit and admin metrics). No email content is stored.

| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| user | FK User, nullable | |
| email_type | enum | `verify_email`, `password_reset`, `password_changed`, `email_change_confirm`, `email_changed_notice`; 🔵 V2: `subscription_started`, `payment_failed`, `subscription_ended` |
| status | enum | `sent`, `failed`, `skipped_limit` |
| created_at | timestamp | |

Index: `(created_at)` for counting the emails sent in the last 24 hours.

## 10. Oinkcast Admin 🟢 V1

### SystemSettings
**One row only** (singleton). Read through a cached getter.

| Field | Type | Default | Allowed | Notes |
|---|---|---|---|---|
| daily_gift_coins | integer | 50 | 1–1,000 | |
| welcome_coins | integer | 100 | 0–10,000 | Given once, after the welcome step |
| max_coins_per_pick | integer | 1,000 | 1–1,000,000 | Total per prediction, including top-ups |
| new_account_days | integer | 3 | 0–90 | Accounts younger than this have the lower limit |
| new_account_max_coins_per_pick | integer | 50 | 1–1,000,000 | Must not be above `max_coins_per_pick` |
| max_owned_rooms | integer | 3 | 1–20 | |
| free_room_member_limit | integer | 30 | 2–30 | V1 rooms can't go above 30 |
| prediction_timer_min_seconds | integer | 30 | 10–3,600 | |
| prediction_timer_max_seconds | integer | 604,800 (7 days) | 60–2,592,000 | Must be above the minimum |
| overdue_refund_days | integer | 7 | 1–90 | Forgotten predictions are refunded this long after they lock |
| ai_helper_daily_limit | integer | 5 | 0–100 | Per user, per Manila day |
| ai_features_enabled | bool | true | | Turns AI on or off |
| minimum_age | integer | 18 | 13–21 | Shown in the welcome step. **Decide with a lawyer** |
| registration_open | bool | true | | |
| maintenance_mode | bool | false | | Pauses picks, gifts, room creation and new predictions |
| maintenance_message | text | "" | max 200 | Shown in a banner |
| updated_by | FK User, nullable | | | Last admin who changed it |
| updated_at | timestamp | | | |
| 🔵 V2: coin_redesign_price, ai_coin_starter_price, ai_coin_starter_daily_limit | integer | decide | | |

The "Allowed" ranges are checked in the service and as database CHECK constraints. Every change also writes an `AdminAuditLog` row with the old and new values. Changes only affect new actions, never past picks or rewards.

### AdminAuditLog
| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| admin | FK User | Who did it |
| action | enum | `ban_user`, `unban_user`, `adjust_coins`, `delete_user`, `reset_username`, `resend_verification`, `send_password_reset`, `approve_coin`, `reject_coin`, `resolve_report`, `resolve_flagged_content`, `delete_room`, `cancel_prediction`, `remove_prediction`, `update_settings`, `add_admin`, `remove_admin`; 🔵 V2: `update_store_item` |
| target_user | FK User, nullable | |
| target_room | FK Room, nullable | |
| target_prediction | FK Prediction, nullable | |
| details | JSON | e.g. old and new values, coin amount |
| reason | text | Required for bans, coin adjustments, deletions |
| created_at | timestamp | |

Rows are never edited or deleted (append-only). Index: `(admin, created_at)`, `(target_user, created_at)`.

### DailyMetrics 🔵 V2
One row per day, saved by a scheduled Celery job, used for admin charts.

| Field | Type |
|---|---|
| date | date, unique |
| total_users, new_users, active_users | integer |
| rooms_created, predictions_created, picks_made | integer |
| coins_in_circulation, coins_from_gifts | bigint |
| emails_sent, ai_uses | integer |
| paid_rooms, revenue_centavos | integer |

## 11. Store 🔵 V2

### StoreItem
| Field | Type | Notes |
|---|---|---|
| id | PK | |
| kind | enum | `grid_size`, `palette` |
| name | text | e.g. "12×12 Grid", "Sunset Palette" |
| value | JSON | Grid size number, or list of colors |
| price_coins | integer | |
| is_active | bool | |

### OwnedItem
| Field | Type | Notes |
|---|---|---|
| user | FK User | |
| item | FK StoreItem | |
| bought_at | timestamp | |

Constraint: unique (user, item). Account-wide, usable in any owned room.

## 12. Billing 🔵 V2

### RoomSubscription
| Field | Type | Notes |
|---|---|---|
| room | FK Room, unique | |
| owner | FK User | Only the owner pays |
| tier | enum | `tier1` (100), `tier2` (500) |
| status | enum | `active`, `past_due`, `cancelled` |
| current_period_end | timestamp | |
| paymongo_id | text | |

### Payment
| Field | Type | Notes |
|---|---|---|
| id | PK | |
| subscription | FK RoomSubscription | |
| amount_centavos | integer | ₱1 = 100 centavos |
| status | enum | `paid`, `failed`, `refunded` |
| paymongo_event_id | text, unique | Prevents processing a webhook twice |
| created_at | timestamp | |

Real money tables never touch `PiggyBank` or `CoinLedger`.

## 13. Later ⚪

- `RoomRecap`: weekly AI summaries
- `Referral`: invite rewards
- `PiggyLine`: pre-generated mascot lines (could be 🔵 V2 if pre-generated)

## 14. Neon Connection Notes 🟢 V1

- Use the **pooled** connection string with `sslmode=require`.
- Django: `conn_max_age=0` and `DISABLE_SERVER_SIDE_CURSORS = True` (details in HOSTING.md).
- Local development can use SQLite (leave `DATABASE_URL` empty). SQLite ignores `select_for_update()`, so the tests for two requests at once only run against PostgreSQL (`TEST_DATABASE_URL`).
- Free plan: 1 GB storage per project. Coin designs and picks are tiny, so this goes a long way.
- Run migrations on each deploy (`python manage.py migrate`).
- Take a manual `pg_dump` backup before big changes and before launch.

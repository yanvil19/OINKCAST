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
      │                          ├─ Prediction ─┬─ Answer
      │                          │              └─ Pick
      │                          └─ RoomSubscription 🔵
      ├─ Report
      ├─ AIUsage
      ├─ EmailLog
      ├─ AdminAuditLog (as admin)
      └─ OwnedItem 🔵 ── StoreItem 🔵

SystemSettings (one row)      DailyMetrics 🔵 (one row per day)
```

**Golden rules**
- Coin balances only change through the service layer, and every change writes a `CoinLedger` row.
- Coins and picks are stored only in PostgreSQL, never in Redis.
- Use database constraints so bad data can't be saved even if code has a bug.

---

## 2. Accounts 🟢 V1

### User
Django's built-in user (or a custom user model, recommended from day one).

| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| username | text, unique | Shown in rooms |
| email | text, unique | |
| avatar_url | text, nullable | From Google or Discord |
| date_joined | timestamp | Used for anti-cheat limits |
| is_banned | bool | default false |
| banned_reason | text, nullable | Set by an admin |
| last_active_at | timestamp, nullable | Updated at most once per hour, for active-user metrics |
| is_staff | bool | **Oinkcast Admin** (together with the "Oinkcast Admin" group) |
| is_superuser | bool | **Super Admin** (you) |

Social login accounts, email addresses (verified or not) and email confirmations are stored by django-allauth's own tables. Admin roles use Django's built-in groups and permissions.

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
| balance_after | integer | |
| admin | FK User, nullable | Set for `admin_adjust` |
| note | text, nullable | Required for `admin_adjust` |
| created_at | timestamp | |

Index: `(user, created_at)`.

## 4. Rooms 🟢 V1

### Room
| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| name | text | |
| owner | FK User | Max 3 rooms per owner (checked in service) |
| visibility | enum | `private`, `public` |
| invite_code | text, unique | e.g. `BUNNY-42` |
| member_limit | integer | **CHECK 2–30** in V1; 🔵 V2 up to 500 by tier |
| member_count | integer | Kept in sync for quick "full" checks |
| tier | enum | `free` in V1; 🔵 V2: `tier1`, `tier2` |
| created_at | timestamp | |
| is_deleted | bool | Soft delete |

### RoomMembership
| Field | Type | Notes |
|---|---|---|
| room | FK Room | |
| user | FK User | |
| role | enum | `owner`, `mod`, `member` |
| joined_at | timestamp | |
| is_banned | bool | If kick/ban is added |

Constraint: **unique (room, user)**.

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
| question | text | |
| rules | text, nullable | From AI helper or typed by mod |
| status | enum | `open`, `resolved`, `cancelled` ("locked" = open and past `locks_at`) |
| locks_at | timestamp | Server rejects picks after this |
| correct_answer | FK Answer, nullable | |
| resolved_by | FK User, nullable | |
| resolved_at | timestamp, nullable | |
| created_at | timestamp | |

Index: `(room, status, created_at)`.

### Answer
| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| prediction | FK Prediction | |
| text | text | |
| order | integer | Display order |
| total_coins | integer | Running total, updated with each pick |
| picker_count | integer | Running count |

At least 2 answers per prediction (checked in service).

### Pick
| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| prediction | FK Prediction | |
| answer | FK Answer | |
| user | FK User | |
| amount | integer | **CHECK amount > 0** |
| reward | integer, nullable | Set when resolved or refunded |
| created_at / updated_at | timestamp | |

Constraint: **unique (prediction, user)**, so one answer per user. Predicting again adds to `amount`.

## 7. Moderation 🟢 V1

### Report
| Field | Type | Notes |
|---|---|---|
| id | PK | |
| reporter | FK User | |
| room | FK Room | |
| target | enum | `coin_design` (later: `room_name`, `prediction`) |
| reason | text | |
| status | enum | `open`, `reviewed`, `dismissed` |
| created_at | timestamp | |

Constraint: unique (reporter, room, target) while open, to stop spam reports.

## 8. AI Usage 🟢 V1

### AIUsage
| Field | Type | Notes |
|---|---|---|
| user | FK User | |
| feature | enum | `prediction_helper`; 🔵 V2: `coin_starter` |
| date | date | |
| count | integer | Compared with the daily limit |

Constraint: unique (user, feature, date).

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

Index: `(created_at)` for counting today's emails.

## 10. Oinkcast Admin 🟢 V1

### SystemSettings
**One row only** (singleton). Read through a cached getter.

| Field | Type | Default | Notes |
|---|---|---|---|
| daily_gift_coins | integer | 50 | CHECK > 0 |
| welcome_coins | integer | decide | Coins for new users |
| max_coins_per_pick | integer | decide | |
| new_account_days | integer | decide | Accounts younger than this have limits |
| new_account_max_coins_per_pick | integer | decide | |
| max_owned_rooms | integer | 3 | |
| free_room_member_limit | integer | 30 | |
| ai_helper_daily_limit | integer | decide | Per user |
| ai_features_enabled | bool | true | Turns AI on or off |
| registration_open | bool | true | |
| maintenance_mode | bool | false | Pauses picks and creation |
| maintenance_message | text | | Shown in a banner |
| updated_by | FK User | | Last admin who changed it |
| updated_at | timestamp | | |
| 🔵 V2: coin_redesign_price, ai_coin_starter_price, ai_coin_starter_daily_limit | integer | decide | |

Every change also writes an `AdminAuditLog` row with the old and new values.

### AdminAuditLog
| Field | Type | Notes |
|---|---|---|
| id | bigint PK | |
| admin | FK User | Who did it |
| action | enum | `ban_user`, `unban_user`, `adjust_coins`, `delete_user`, `resend_verification`, `send_password_reset`, `approve_coin`, `reject_coin`, `resolve_report`, `delete_room`, `cancel_prediction`, `update_settings`, `add_admin`, `remove_admin`; 🔵 V2: `update_store_item` |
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
| paid_rooms, revenue_php | integer |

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
| amount_php | integer | In centavos |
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
- Free plan: 1 GB storage per project. Coin designs and picks are tiny, so this goes a long way.
- Run migrations on each deploy (`python manage.py migrate`).
- Take a manual `pg_dump` backup before big changes and before launch.

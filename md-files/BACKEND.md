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
| AI | **anthropic** or **openai** Python SDK | 🟢 V1 |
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
│   ├── accounts/           # 🟢 V1 users, profiles
│   ├── piggybank/          # 🟢 V1 balances, daily gift, coin ledger
│   ├── rooms/              # 🟢 V1 rooms, members, mods, invite codes
│   ├── predictions/        # 🟢 V1 predictions, answers, picks, rewards
│   ├── coins/              # 🟢 V1 coin designs, templates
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

### Reward formula 🟢 V1

```
reward = coins_put_in + floor(coins_put_in / correct_pool * other_pool)
```
- Leftover coins from rounding go to the largest correct picks first (largest remainder), so no coins are created or lost.
- If **nobody picked the correct answer**, refund everyone.
- If **only one answer** has picks, refund everyone.

## 4. API Endpoints

All under `/api/`. Auth uses session cookies from allauth.

### Accounts 🟢 V1
| Method | Path | What it does |
|---|---|---|
| GET | `/me` | Current user, balance, gift status |
| `/_allauth/...` | (allauth headless) | Login, logout, social login, sign-up, verify email, forgot and reset password, change password, change email (emails sent through Brevo) |

### Piggy Bank 🟢 V1
| Method | Path | What it does |
|---|---|---|
| GET | `/piggybank` | Balance and next gift time |
| POST | `/piggybank/gift` | Collect the daily gift (amount from system settings, fails if not ready) |
| GET | `/piggybank/history` | Coin ledger |

### Rooms 🟢 V1
| Method | Path | What it does |
|---|---|---|
| GET | `/rooms/mine` | Rooms I own or joined |
| GET | `/rooms/public` | Browse public rooms |
| POST | `/rooms` | Create room (max 3 owned, limit 2–30 in V1) |
| GET | `/rooms/{id}` | Room details |
| PATCH | `/rooms/{id}` | Edit room (owner) |
| POST | `/rooms/join/{code}` | Join by invite code |
| POST | `/rooms/{id}/join` | Join a public room |
| POST | `/rooms/{id}/leave` | Leave room |
| POST | `/rooms/{id}/mods/{user_id}` | Make mod (owner) |
| DELETE | `/rooms/{id}/mods/{user_id}` | Remove mod (owner) |

### Predictions 🟢 V1
| Method | Path | What it does |
|---|---|---|
| GET | `/rooms/{id}/predictions` | Active and past predictions |
| POST | `/rooms/{id}/predictions` | Create (owner or mod) |
| POST | `/predictions/{id}/picks` | Make a pick |
| POST | `/predictions/{id}/resolve` | Pick correct answer (owner or mod) |
| POST | `/predictions/{id}/cancel` | Cancel and refund (owner or mod) |

### Coins 🟢 V1
| Method | Path | What it does |
|---|---|---|
| GET | `/coins/templates` | Free starter templates |
| PUT | `/rooms/{id}/coin` | Save coin design (owner), runs AI check |

### Moderation 🟢 V1
| Method | Path | What it does |
|---|---|---|
| POST | `/rooms/{id}/coin/report` | Report coin design |

### AI 🟢 V1
| Method | Path | What it does |
|---|---|---|
| POST | `/ai/prediction-helper` | Rough idea → question, answers, rules |

### Store 🔵 V2
| Method | Path | What it does |
|---|---|---|
| GET | `/store/items` | Grid sizes and palettes with prices |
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

| Method | Path | What it does |
|---|---|---|
| GET | `/admin/metrics/overview` | Metric cards (cached for a few minutes) |
| GET | `/admin/users?search=&filter=` | Search and list users (paginated) |
| GET | `/admin/users/{id}` | User details |
| POST | `/admin/users/{id}/ban` | Ban with reason |
| POST | `/admin/users/{id}/unban` | Unban with reason |
| POST | `/admin/users/{id}/adjust-coins` | Add or remove coins (reason required) |
| POST | `/admin/users/{id}/resend-verification` | Resend verification email |
| POST | `/admin/users/{id}/send-password-reset` | Send password reset email |
| DELETE | `/admin/users/{id}` | Delete account (personal data removed) |
| GET | `/admin/reports` | Reports list |
| POST | `/admin/reports/{id}/resolve` | Mark reviewed or dismissed |
| GET | `/admin/coin-designs/pending` | Coin designs waiting for review |
| POST | `/admin/coin-designs/{id}/approve` | Approve |
| POST | `/admin/coin-designs/{id}/reject` | Reject (default coin shown) |
| DELETE | `/admin/rooms/{id}` | Delete room |
| POST | `/admin/predictions/{id}/cancel` | Cancel and refund |
| GET | `/admin/settings` | Current system settings |
| PATCH | `/admin/settings` | Update system settings |
| GET | `/admin/audit-log` | Admin action history |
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

### Rooms 🟢 V1
- Max **3 owned rooms** per account.
- Member limit **2–30** (free tier).
- Invite codes are short and readable, e.g. `BUNNY-42`.
- Only the owner can add or remove mods.

### Predictions 🟢 V1
- Only owner or mods create, resolve and cancel.
- Everyone, including owner and mods, can pick.
- Picks rejected if `now >= locks_at` (server time).
- One answer per user per prediction. Predicting again adds to the same answer.
- Resolve and cancel only work once.

### Daily Gift 🟢 V1
- Amount from system settings (default **50 coins**), available when `now >= last_gift_at + 24 hours`.

### System Settings 🟢 V1
- Limits and amounts are read from `SystemSettings` (see DATABASE.md), never hard-coded in features.
- Use one cached getter, e.g. `get_system_settings()`, refreshed when an admin saves changes.
- Defaults: daily gift 50, max owned rooms 3, free room member limit 30.
- **Maintenance mode:** the site stays readable, but picks, room creation and predictions are paused with a friendly banner.
- **Registration closed:** new sign-ups are blocked, existing users can still log in.

### Oinkcast Admin 🟢 V1
- Roles: **Oinkcast Admin** (`is_staff` + "Oinkcast Admin" group) and **Super Admin** (`is_superuser`, you).
- Only the Super Admin can add or remove admins.
- Admins can't ban, demote or delete themselves, other admins, or the Super Admin.
- **Coin adjustments** go through `piggybank/services.py` as `admin_adjust` ledger entries with a required reason. Only for fixing mistakes, never as prizes (see PROJECT-PROTECTION.md).
- Every admin write action creates an `AdminAuditLog` row in the same transaction.

### Paid Tiers 🔵 V2
- Free up to 30, tier 1 up to 100, tier 2 up to 500.
- If the subscription ends, nobody is kicked; joining is blocked while members > 30.
- Real money never buys coins.

### Store 🔵 V2
- Anyone can buy, purchases are account-wide.
- First coin design free, redesign costs coins.

## 6. Live Updates (Channels) 🟢 V1

- WebSocket route: `/ws/rooms/<room_id>/`
- On connect: check the user is logged in and a member, then add them to group `room_<room_id>`.
- After a pick, lock, resolve or cancel, the service sends an event to the group **after the database transaction commits** (`transaction.on_commit`).
- Events: `pick_made`, `prediction_created`, `prediction_locked`, `prediction_resolved`, `prediction_cancelled`, `member_joined`.

## 7. AI Integration

### V1 Features 🟢 V1
- **Coin design checker:** sends the coin as a small image to an AI vision model. If flagged → coin status `pending_review` and shows the default coin.
- **Text moderation:** checks room names, questions and answers for public rooms.
- **Prediction helper:** returns JSON `{question, answers, rules}`.

### V1 Rules 🟢 V1
- AI is only called from the server. The API key lives in environment variables.
- Use a small, cheap model.
- Async calls with a **timeout**. If the check fails or times out → `pending_review`, never auto-approve.
- **Per-user daily limits** stored in the database (see DATABASE.md `AIUsage`).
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

**Django Admin** stays as a backup for the **Super Admin only** (deep data checks and fixes), with pages for:
- Users and balances (read-only balance, change only through a logged admin adjustment)
- Rooms and members
- Predictions (with admin cancel and refund action)
- Coin designs pending review (approve or reject actions)
- Reports
- AI usage

🔵 V2 adds: store items, purchases, subscriptions, payments.

### Metrics 🟢 V1
- Calculated with database queries and cached for a few minutes, so the dashboard stays fast.
- Active users use `User.last_active_at` (updated at most once per hour per user to save writes).
- Emails sent today come from the `EmailLog` table.

### Metrics Snapshots 🔵 V2
- A Celery beat job saves one `DailyMetrics` row per day for charts.

## 9. Settings and Environment Variables 🟢 V1

| Name | What it is |
|---|---|
| `SECRET_KEY` | Django secret |
| `DEBUG` | `False` in production |
| `ALLOWED_HOSTS` | `api.oinkcast.com,...` |
| `DATABASE_URL` | Neon connection string |
| `REDIS_URL` | Render Key Value internal URL |
| `FRONTEND_URL` | `https://oinkcast.com` |
| `AI_API_KEY` | Claude or OpenAI key |
| `GOOGLE_CLIENT_ID` / `GOOGLE_SECRET` | Google login |
| `DISCORD_CLIENT_ID` / `DISCORD_SECRET` | Discord login |
| `BREVO_API_KEY` | Brevo API key for sending emails |
| `DEFAULT_FROM_EMAIL` | `Oinkcast <no-reply@oinkcast.com>` |
| `BREVO_DAILY_LIMIT` | `300` (free plan) |
| `PAYMONGO_SECRET_KEY` / `PAYMONGO_WEBHOOK_SECRET` | 🔵 V2 payments |

Cookie and CORS settings are in HOSTING.md.

## 10. Testing 🟢 V1

Must-have tests before launch:
- Gift can't be collected twice in 24 hours
- Picks can't exceed balance, even with two requests at the same time
- Picks after lock are rejected
- Reward totals equal the coin pool exactly
- Refund returns every coin
- Resolve and cancel can't run twice
- Non-mods can't create, resolve or cancel
- 4th owned room is rejected
- Non-admins get 403/404 on every `/api/admin/` endpoint
- Admins can't change other admins or the Super Admin
- Coin adjustments need a reason and create ledger + audit log rows
- Settings changes are logged and take effect
- Forgot password gives the same response for existing and unknown emails
- Email change only applies after the new email is verified

## 11. Emails (Brevo) 🟢 V1

### Setup
- Package: **django-anymail** with the Brevo backend.
```python
EMAIL_BACKEND = "anymail.backends.brevo.EmailBackend"
ANYMAIL = {"BREVO_API_KEY": os.environ["BREVO_API_KEY"]}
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

### Templates
- Override allauth templates in `templates/account/email/` with Oinkcast-styled HTML + plain text versions (see STYLES.md).
- Links point to the frontend pages (`/verify-email/:key`, `/reset-password/:key`).

### Daily limit (300 on the free plan)
- Every sent email writes an `EmailLog` row (type, status, time). No email body or personal content stored.
- Before sending, check today's count against `BREVO_DAILY_LIMIT`. If reached, don't send, log it, and return a friendly error.
- Admin metrics show **emails sent today / 300**.
- Sending happens in the request in V1 (no Celery). 🔵 V2: send through Celery with retries.

### V2 Emails 🔵 V2
- Subscription started, payment failed, subscription ended.

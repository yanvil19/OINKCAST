# Oinkcast: HOSTING 🐷☁️

Where each part of Oinkcast runs, how to set it up, and when to upgrade.

**Version labels**
- 🟢 **V1**: part of version 1 (free build and test setup)
- 🔵 **V2**: part of version 2 (paid hosting, payments)
- ⚪ **Later**: after version 2

> Free plan limits change. Check each provider's pricing page before relying on these numbers.

---

## 1. Overview

| Part | 🟢 V1 (free) | 🔵 V2 (paid) |
|---|---|---|
| Frontend | Cloudflare Pages (free) | Cloudflare Pages (free) |
| Django API + WebSockets | Render free web service | Render paid instance, or Railway Hobby |
| Redis | Render free Key Value | Render paid Key Value, or Railway Redis |
| Background jobs | None (no Celery) | Celery worker on Render or Railway |
| Database | Neon free | Neon free or paid |
| Emails | Brevo free (300/day) | Brevo free, or a paid plan if needed |
| Payments | None | PayMongo |
| Estimated cost | **$0/month** for hosting. Still costs money: the domain (about $10–15/year). AI calls use Google AI Studio's free tier ($0, with daily limits per model) | Roughly **$5–25/month** to start, depending on host and usage, plus domain and AI |

```
             ┌──────────────────────────┐
  Browser ──▶│  Cloudflare Pages        │  oinkcast.site
             │  React + Vite + Tailwind │
             └────────────┬─────────────┘
                          │  HTTPS API + WebSocket
                          ▼
             ┌──────────────────────────┐
             │  Render Web Service      │  api.oinkcast.site
             │  Django + Ninja +        │
             │  Channels (Uvicorn)      │
             └───────┬──────────┬───────┘
                     ▼          ▼
       ┌──────────────────┐  ┌──────────────────────┐
       │ Render Key Value │  │ Neon PostgreSQL      │
       │ (Redis)          │  │ users, rooms, picks, │
       │ live totals only │  │ coins                │
       └──────────────────┘  └──────────────────────┘
```

---

## 2. Local Development 🟢 V1

- **Quick start (no Docker):** leave `DATABASE_URL` and `REDIS_URL` empty. Django uses SQLite, an in-memory cache and an in-memory channel layer. Good enough for one developer.
- **Closer to production:** `docker-compose.yml` runs PostgreSQL and Redis on your computer; put their URLs in `.env`.
- Django: `uvicorn config.asgi:application --reload`
- React: `npm run dev`. Vite forwards `/api`, `/_allauth` and `/ws` to Django on port 8000, so the browser sees one origin and no CORS setup is needed locally.
- Emails print in the Django terminal (console email backend).
- Settings in `.env`. Commit only `.env.example`, never real keys.
- See `README.md` for the exact commands.

## 3. Frontend: Cloudflare Pages 🟢 V1

**Free plan:** 500 builds/month, 1 build at a time, up to 20,000 files, 25 MiB per file, commercial use allowed.

**Setup**
1. Push the monorepo to GitHub.
2. Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**.
3. Build settings:
   - Root directory: `frontend`
   - Build command: `npm run build`
   - Output directory: `dist`
4. Environment variable: `VITE_API_URL` = `https://api.oinkcast.site`. The build stops with a clear message when it's missing. `frontend/.node-version` already picks Node 24.
5. Push to `main` deploys automatically. Other branches get preview URLs.

React routes work automatically (Pages serves `index.html` for unknown paths when there's no `404.html`).

Security headers (the CSP and friends, SECURITY.md section 9) come from `frontend/public/_headers`, which the build copies into `dist`. It names `api.oinkcast.site` directly. Keep it aligned with `VITE_API_URL` if the API moves. After the first deploy, check that "Log in with Google" and "Log in with Discord" still reach the provider: the CSP's `form-action` must allow every address on the way.

Stays the same in 🔵 V2.

## 4. Backend: Render Free Web Service 🟢 V1

**Free plan:** sleeps after 15 minutes idle, about 1 minute to wake, WebSockets drop when asleep, 750 instance hours per month per workspace, no free background workers.

**Setup**
1. Render: **New → Web Service**, connect the repo.
2. Settings:
   - Root directory: `backend`
   - Region: **Singapore** (if listed; same region as Key Value)
   - Instance type: **Free**
   - Build command:
     ```
     pip install -r requirements.txt && python manage.py check --deploy && python manage.py collectstatic --noinput && python manage.py migrate
     ```
     `check --deploy` stops the build when a production setting is missing (`apps/common/checks.py`), before anything touches the database. Without it the site would start anyway on a laptop default, for example keeping everyone's coins in a SQLite file that Render deletes on restart. Its two HSTS warnings (W005, W021) are fine.
   - Start command:
     ```
     uvicorn config.asgi:application --host 0.0.0.0 --port $PORT
     ```
   - Health check path (under Advanced): `/api/health`
3. Environment variables: see BACKEND.md section 9. Render sets `RENDER_EXTERNAL_HOSTNAME`, `PORT` and `FORWARDED_ALLOW_IPS` by itself.

**No shell on the free plan.** Run management commands from a laptop against the production database instead. In Command Prompt (the quotes matter: the address has a `&` in it):
```
cd backend
.venv\Scripts\activate
set "DATABASE_URL=<the Neon connection string>"
python manage.py createsuperuser
set "DATABASE_URL="
```

**After the first deploy, check on the live site:**
- Log in with an email account. If every login answers 403, the `CLIENT_IP_HEADER` header isn't reaching Django (SECURITY.md section 7).
- Type a wrong password 6 times in a minute: the last one must be refused as too many tries.
- Open a room on two phones, leave both alone for a minute, then pick on one: the other must show it.

**Handling the sleep**
- Frontend shows *"Piggy is waking up..."* on slow requests.
- WebSocket auto-reconnects and re-fetches room state.

## 5. Redis: Render Free Key Value 🟢 V1

**Free plan:** memory only, wiped on restart, at most **50 connections**.

- Used as the Channels message board for live totals, and as Django's cache (system settings, admin metrics, rate limits). That data is temporary, so losing it is fine.
- **Never store coins or picks in Redis.**

**Setup**
1. Render: **New → Key Value**, Free plan, **same region** as the web service.
2. Copy the **internal** URL into `REDIS_URL`.

```python
CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels_redis.core.RedisChannelLayer",
        "CONFIG": {"hosts": [{"address": os.environ["REDIS_URL"], "socket_timeout": 15}]},
    }
}
```

Two settings keep Redis working in production (`config/settings.py`, both have tests):
- **`socket_timeout` longer than 5 seconds.** The channel layer lets Redis wait 5 seconds for the next update, and redis-py 8 stops listening after 5 seconds by default, so every quiet room's connection crashed.
- **One shared pool of 15 connections for the cache** (`apps/common/redis_pool.py`). Under ASGI, Django opens new Redis connections for every request and never closes them, which fills the 50 after a short burst of visitors.

## 6. Database: Neon Free 🟢 V1

**Why not Render's free Postgres:** it expires after 30 days, then gets deleted after a 14-day grace period.

**Neon free plan:** 1 GB storage per project, 100 compute hours per project per month, sleeps after 5 minutes idle, writes blocked over 1 GB (no surprise bill).

**Landing page and compute hours:** the landing page asks for its numbers every 10 seconds while it's showing, and the server counts them once per 10 seconds from the cache (one small query, however many visitors). Logged-in pages say "I'm here" every 45 seconds, which writes at most once a minute per player. So an open, visible page keeps Render and Neon awake like any other use, and hidden tabs stop asking. If compute hours run low, raise the cache time (`LANDING_STATS_CACHE_SECONDS`) and the page's refresh time together.

**Setup**
1. Create a Neon project in a region near Singapore (e.g. AWS Asia Pacific Singapore, if listed).
2. Copy the **pooled** connection string (host contains `-pooler`) into `DATABASE_URL`.

```python
import dj_database_url

DATABASES = {
    "default": dj_database_url.config(
        default=os.environ["DATABASE_URL"],
        conn_max_age=0,
        ssl_require=True,
    )
}
DATABASES["default"]["DISABLE_SERVER_SIDE_CURSORS"] = True
```

**Backups:** take a manual `pg_dump` before big changes and before launch.

## 7. Domain, Cookies and CORS 🟢 V1

Buy **oinkcast.site** early and manage DNS in Cloudflare.

| Address | Points to |
|---|---|
| `oinkcast.site` | Cloudflare Pages custom domain |
| `www.oinkcast.site` | Redirect to `oinkcast.site` (a Cloudflare redirect rule): the API only answers pages on `oinkcast.site` |
| `api.oinkcast.site` | Render web service (CNAME + custom domain in Render), **DNS only** (gray cloud) |

- Turn on **Always Use HTTPS** in Cloudflare (SSL/TLS → Edge Certificates). A page opened on `http://` isn't the address the API allows, so nothing on it would load.
- Same main domain → login cookies work simply. Without a domain (`pages.dev` + `onrender.com`), cookies are cross-site. **iPhones always block those, so nobody could log in on one.**
- Google and Discord login: register these exact callback addresses, with the slash at the end:
  - `https://api.oinkcast.site/accounts/google/login/callback/`
  - `https://api.oinkcast.site/accounts/discord/login/callback/`

```python
CORS_ALLOWED_ORIGINS = [os.environ["FRONTEND_URL"]]
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = (*default_headers, "x-password-reset-key")  # the reset password page sends it
CSRF_TRUSTED_ORIGINS = [os.environ["FRONTEND_URL"]]
CSRF_COOKIE_DOMAIN = os.environ["COOKIE_DOMAIN"]  # ".oinkcast.site"
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
```

- `CSRF_COOKIE_DOMAIN` must be `.oinkcast.site`: the React app on `oinkcast.site` reads the CSRF cookie to send it back in a header.
- The **session cookie stays on `api.oinkcast.site` only** (no `SESSION_COOKIE_DOMAIN`). The frontend never needs to read it, so there's no reason to send it to other subdomains.

## 8. Emails: Brevo 🟢 V1

**Free plan:** up to **300 emails per day**. The free plan may add Brevo branding to emails. Check current limits on Brevo's site.

**Used for:** verify email, forgot password, password changed, change email (see BACKEND.md section 11).

**Setup**
1. Create a Brevo account and turn on **2FA**.
2. **Add and verify the domain** `oinkcast.site` in Brevo.
3. Add the DNS records Brevo shows (in Cloudflare DNS):
   - **Brevo code / verification** record
   - **DKIM** record(s)
   - **DMARC** record, e.g. start with `v=DMARC1; p=none; rua=mailto:...` and tighten later
   - These help emails land in the inbox, not spam.
4. Create the sender **`no-reply@oinkcast.site`** (name: Oinkcast).
5. Create an **API key** and add it to Render as `BREVO_API_KEY`.
6. Add `DEFAULT_FROM_EMAIL` and `BREVO_DAILY_LIMIT=300` to Render.
7. Local development uses Django's console email backend, so no real emails are sent while testing.

**Watch the limit**
- The admin dashboard shows emails sent today out of 300.
- If you often get close to 300, upgrade the Brevo plan (🔵 V2).

## 9. No Celery in the Free Setup 🟢 V1

- AI checks run inside the request with a timeout. On failure → `pending_review` (coins) or the review queue (text).
- Prediction locking uses `locks_at`, no background job needed.
- Daily gift uses `last_gift_at`, no background job needed.
- Forgotten predictions are refunded when someone opens the room or their piggy bank. To sweep everything, run `python manage.py refund_overdue_predictions` from a laptop with the production `DATABASE_URL` (section 4), or from an outside scheduler later.

## 10. Upgrading Hosting 🔵 V2

Upgrade when:
- The 1-minute wake-up or dropped live totals bother users
- You need Celery for slower AI tasks or scheduled jobs
- The database nears 1 GB or compute hours run out
- You start charging for rooms (PayMongo needs a reliable, always-on webhook endpoint)

**Option A: stay on Render**
- Web service → paid instance (no sleep)
- Add a **background worker** for Celery
- Key Value → paid plan if you need persistence (Celery queue)

**Option B: move backend to Railway (Hobby, ~$5/month + usage)**
- Django web service, Celery worker, Redis (and optionally Postgres) in one project
- Same build and start commands

**Both options:** Cloudflare Pages stays free, and Neon can stay free while it fits.

## 11. Celery Worker 🔵 V2

- Start command: `celery -A config worker -l info`
- Scheduler (🔵 V2, for daily metrics snapshots and refunding forgotten predictions; ⚪ Later also recaps): `celery -A config beat -l info`
- Uses the same `REDIS_URL` (paid Redis with persistence recommended for queues).

## 12. Payments: PayMongo 🔵 V2

- Add `PAYMONGO_SECRET_KEY` and `PAYMONGO_WEBHOOK_SECRET` to backend environment variables.
- Register webhook URL: `https://api.oinkcast.site/api/billing/webhook`
- The backend must be always-on (paid instance) so webhooks aren't missed.
- Test with PayMongo's test mode before going live.

## 13. Later ⚪

- Move to a VPS (DigitalOcean or Hetzner) with Docker if costs grow
- Bigger database plan and automated backups
- Error tracking (e.g. Sentry) and uptime monitoring

---

## Checklist

### 🟢 V1
- [ ] Push monorepo to GitHub
- [ ] Create Neon project, copy pooled `DATABASE_URL`
- [ ] Create Render Key Value (Free, Singapore), copy internal `REDIS_URL`
- [ ] Create Render web service (Free, Singapore, root `backend`)
- [ ] Add backend environment variables (including `DJANGO_ADMIN_PATH`, `COOKIE_DOMAIN`, `CLIENT_IP_HEADER`, `AI_API_KEY`, `AI_MODELS`)
- [ ] Set the health check path to `/api/health`
- [ ] Create the Google AI Studio API key in a Google project **without billing**, so it stays on the free tier
- [ ] Create Cloudflare Pages project (root `frontend`, output `dist`)
- [ ] Buy domain, point `oinkcast.site` and `api.oinkcast.site` (DNS only), redirect `www`, turn on Always Use HTTPS
- [ ] Set CORS, CSRF and cookie settings
- [ ] Brevo account with 2FA, domain verified (DKIM, DMARC), sender created
- [ ] Add `BREVO_API_KEY`, `DEFAULT_FROM_EMAIL`, `BREVO_DAILY_LIMIT` to Render
- [ ] Test sign-up, forgot password, change password and change email emails
- [ ] Create your Super Admin account and turn on 2FA
- [ ] Add wake-up loader and WebSocket auto-reconnect
- [ ] Test the full flow with two accounts, one on an iPhone and one on an Android phone
- [ ] Do the checks after the first deploy (section 4)

### 🔵 V2
- [ ] Upgrade backend to an always-on paid instance (Render or Railway)
- [ ] Add Celery worker and paid Redis
- [ ] Set up PayMongo keys and webhook
- [ ] Test payments in test mode
- [ ] Set up regular database backups
- [ ] Review Brevo usage, upgrade plan if needed
- [ ] Add Celery beat for daily metrics snapshots

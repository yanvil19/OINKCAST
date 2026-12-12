# Oinkcast 🐷

A free-to-play prediction game. Friends make rooms, ask fun questions and put free pixel
coins on their guesses. Coins are free game points: they can't be bought, sold or
exchanged, and they have no real-world value.

- Docs: `md-files/` (start with `oinkcast-v1.md`)
- Coding rules: `md-files/CODING-RULES.md`

## Quick start (Windows)

After the one-time setup in [Backend](#backend) and [Frontend](#frontend), run `dev` from
the project folder in Command Prompt (`.\dev` in PowerShell), or double-click `dev.cmd`. It
opens two windows: the backend (runs
`migrate`, then uvicorn on http://localhost:8000) and the frontend (http://localhost:5173).
Close a window to stop that server.

## Status

- **Backend (Django):** V1 is built and tested.
- **Frontend (React):** built so far:
  - The theme from `STYLES.md` (monochrome colors with light and dark modes, Geist
    fonts), the page layout with the coins footer, the not-found and error pages.
  - Login and sign-up (email, plus Google and Discord when their keys are set), email
    verification, forgot and reset password, two-factor login with its setup page for
    admins (`/settings/security`), the welcome step (username, age, Terms, welcome coins).
  - The legal and help pages (`/terms`, `/privacy`, `/rules`, `/help`).
  - The "Piggy is waking up..." loader while the free backend wakes up.
  - The piggy bank and daily gift box on the player home, and the balance in the top bar.
  - The profile page with the coin history (`/profile`).
  - Account settings: change the username, password and email, and delete the account (`/settings/account`).
  - My rooms on the player home, and Explore for public rooms (`/explore`).
  - The room page (`/rooms/:roomId`): predictions with live totals, past results, members, invite link, join and leave.
  - Joining by invite link (`/join/:code`, also before logging in) or by typing a room code on the home page.
  - Making a room (`/rooms/new`) and designing its coin.
  - Picks: choose an answer and coins, confirm, and add more coins later.
  - Owners and mods: making predictions, then locking early, giving the result or cancelling.
  - The AI helper on the new prediction form ("Help me write this"), when an AI key is set.
  - Live room updates over the WebSocket: totals, locks, results, members, and "This room was closed.".
  - The win moment (confetti and the room's coins raining) and the lose moment (sad piggy).
  - Room settings for owners (`/rooms/:roomId/settings`): details, coin, mods, invite code, delete.
  - Report a room's coin to the admins.
  - A welcome section for each landing page: visitors and players at `/`, admins and the
    Super Admin at `/admin` (after 2FA).
  - In the admin area, the system settings page (`/admin/settings`): the Super Admin
    changes the settings, other admins can only view them.
  - The admin home's number cards (players, rooms, predictions, coins, limits, and what
    needs attention).
  - Admin users: search and filter users, a user page with ban, coin adjustments, emails,
    username reset and account deletion.
  - Admin moderation: coin reports, coins and text waiting for review, and a room lookup to
    delete rooms or cancel and remove predictions.
  - Admin audit log: every admin action, filtered by admin, action, user and dates.
  - Admins page (Super Admin only): the admin list with their 2FA, adding and removing admins.
  - Security headers for Cloudflare Pages (`frontend/public/_headers`): the Content-Security-Policy
    and friends (SECURITY.md section 9).

## Backend

Needs Python 3.14.

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env            # DEBUG=true is all a laptop needs
python manage.py migrate
uvicorn config.asgi:application --reload    # http://localhost:8000
```

- No Docker needed: with `DATABASE_URL` and `REDIS_URL` empty, Django uses SQLite and
  in-memory stand-ins for Redis (fine for one developer).
- Emails print in the terminal until `BREVO_API_KEY` is set. They're quoted-printable: to
  open a verification link, join the lines that end in `=` and turn `=3D` back into `=`.
- AI uses the free Gemini models from Google AI Studio: put a free API key from
  aistudio.google.com in `AI_API_KEY`. `AI_MODELS` in `.env.example` lists the models and
  their free limits. Without a key, AI features act as unavailable: coin designs,
  pixel frames and public names wait for an admin to review them.
- API docs (only with `DEBUG=true`): http://localhost:8000/api/docs
- Play due minigames and refund forgotten questions (run every hour in production):
  `python manage.py refund_overdue_predictions`
- Is everything set for production? `python manage.py check --deploy` (HOSTING.md section 4)
- First Super Admin: `python manage.py createsuperuser`, log in, finish the welcome step,
  then turn on 2FA in the app. The admin area needs a login with 2FA.

### Tests and checks

```bash
cd backend
python -m pytest                       # the two-requests-at-once tests need PostgreSQL
ruff check . && ruff format --check .
```

To run the PostgreSQL row-lock tests too, start the database with `docker compose up -d`
and set `TEST_DATABASE_URL` (see `docker-compose.yml`).

## Frontend

Needs Node 24.

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173 (forwards /api, /_allauth, /accounts and /ws to Django)
npm test
npm run lint
npm run typecheck
```

Copy `frontend/.env.example` to `.env.local` only if you need to point at another API.

## Optional: PostgreSQL and Redis on your computer

`docker compose up -d`, then put the URLs from `docker-compose.yml` in `backend/.env`.

# Oinkcast 🐷

A free-to-play prediction game. Friends make rooms, ask fun questions and put free pixel
coins on their guesses. Coins are free game points: they can't be bought, sold or
exchanged, and they have no real-world value.

[Play Oinkcast](https://oinkcast.site/)

## Quick start (Windows)

After the one-time setup in [Backend](#backend) and [Frontend](#frontend), run `dev` from
the project folder in Command Prompt (`.\dev.cmd` in PowerShell), or double-click `dev.cmd`. It
opens two windows: the backend (runs
`migrate`, then uvicorn on http://localhost:8000) and the frontend (http://localhost:5173).
Close a window to stop that server.

## Status

- **Backend (Django):** V1 is built and tested.
- **Frontend (React):** built so far:
  - A monochrome theme with light and dark modes and Geist fonts, a page layout with
    the coins footer, and not-found and error pages.
  - Login and sign-up (email, plus Google and Discord when their keys are set), email
    verification, forgot and reset password, two-factor login with its setup page for
    admins (`/settings/security`), the welcome step (username, age, Terms, welcome coins).
  - The legal and help pages (`/terms`, `/privacy`, `/rules`, `/help`).
  - The "Piggy is waking up..." loader while the free backend wakes up.
  - The piggy bank and daily gift box on the player home, and the balance in the top bar.
  - The profile page with coin history and custom pixel frames (`/profile`).
  - Account settings: change the username, password and email, and delete the account (`/settings/account`).
  - My rooms on the player home, and Explore for public rooms (`/explore`).
  - The room page (`/rooms/:roomId`): predictions with live totals, past results, members, invite link, join and leave.
  - Joining by invite link (`/join/:code`, also before logging in) or by typing a room code on the home page.
  - Making a room (`/rooms/new`) and designing its coin.
  - Picks: choose an answer and coins, confirm, and add more coins later.
  - Owners and mods: making predictions, then locking early, giving the result or cancelling.
  - Room minigames, including Pig Race and Pig Splash, with automatic results and replays.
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
  - Security headers for Cloudflare Pages, including the Content Security Policy
    in `frontend/public/_headers`.

## Backend

Needs Python 3.14. From the repository root, run these commands in PowerShell.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe -m uvicorn config.asgi:application --reload
```

Copy the example `.env` only on first setup. The API runs at `http://localhost:8000`.
On macOS or Linux, use `.venv/bin/python` and `cp .env.example .env`.

- No Docker needed: with `DATABASE_URL` and `REDIS_URL` empty, Django uses SQLite and
  in-memory stand-ins for Redis (fine for one developer).
- In local development, emails print in the terminal until `BREVO_API_KEY` is set. They're
  quoted-printable: to open a verification link, join the lines that end in `=` and turn `=3D`
  back into `=`.
- AI uses the free Gemini models from Google AI Studio: put a free API key from
  aistudio.google.com in `AI_API_KEY`. `AI_MODELS` in `.env.example` lists the models and
  their free limits. Without a key, AI features act as unavailable: coin designs,
  pixel frames and public names wait for an admin to review them.
- API docs (only with `DEBUG=true`): http://localhost:8000/api/docs
- Run `python manage.py refund_overdue_predictions` to play due minigames and refund forgotten
  questions. Schedule it hourly if you want that sweep to run automatically in production.
- Check production settings with `python manage.py check --deploy`.
- First Super Admin: `python manage.py createsuperuser`, log in, finish the welcome step,
  then turn on 2FA in the app. The admin area needs a login with 2FA.

### Tests and checks

From `backend` in PowerShell:

```powershell
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\ruff.exe format --check .
```

To run the PostgreSQL row-lock tests too, start the database with `docker compose up -d`
and set `TEST_DATABASE_URL` (see `docker-compose.yml`).

## Frontend

Needs Node 24. From the repository root in PowerShell:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

The frontend runs at `http://localhost:5173` and forwards `/api`, `/_allauth`, `/accounts`,
and `/ws` to Django. In a separate terminal from `frontend`, run `npm.cmd test`,
`npm.cmd run lint`, and `npm.cmd run build` to check changes. Use `npm` on macOS or Linux.

Copy `frontend/.env.example` to `.env.local` only if you need to point at another API.

## Optional: PostgreSQL and Redis on your computer

`docker compose up -d`, then put the URLs from `docker-compose.yml` in `backend/.env`.

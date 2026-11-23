# Oinkcast

@md-files/CODING-RULES.md

- Product and V1 scope: `md-files/oinkcast-v1.md`. Other docs: `md-files/BACKEND.md`, `FRONTEND.md`,
  `DATABASE.md`, `SECURITY.md`, `STYLES.md`, `HOSTING.md`, `PROJECT-PROTECTION.md`, `MINIGAMES.md`.
- Backend: `backend/` (Django 6.1, Django Ninja, django-allauth headless, Channels).
  - Tests: `cd backend && .venv/Scripts/python -m pytest`. Lint: `.venv/Scripts/ruff check .`
  - `manage.py` refuses to start without `SECRET_KEY` unless `DEBUG=true`.
  - Email settings use Django 6.1's `MAILERS` (not `EMAIL_BACKEND`).
- Frontend: `frontend/` (Vite 8, React 19, React Router 8, TanStack Query 5, Tailwind v4).
  - React Router 8: import `RouterProvider` from `react-router/dom`, everything else from `react-router`.
  - TypeScript stays on 6.0: typescript-eslint doesn't support TypeScript 7 yet.
  - jsdom stays on 29: newer versions need Node 24.15+.

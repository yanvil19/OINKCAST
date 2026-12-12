# Oinkcast: CODING RULES 🐷📏

Instructions for any coding agent (or person) writing code for Oinkcast.

**The number one rule: write code that humans can read easily.**

Readable code beats short code. If making code shorter makes it harder to understand, keep it longer. Verbose but clear is good. Clever but confusing is not.

---

## 0. Before You Write Code

1. Read the docs for the part you're working on:
   - `oinkcast-v1.md` (what V1 includes and the decisions made)
   - `FRONTEND.md`, `BACKEND.md`, `DATABASE.md`, `HOSTING.md`, `SECURITY.md`, `STYLES.md`, `PROJECT-PROTECTION.md`, `MINIGAMES.md`
2. Check the **version label** (🟢 V1, 🔵 V2, ⚪ Later). **Only build what belongs to the current version.** Don't add V2 features while working on V1.
3. If the docs don't answer something, or two docs disagree, **stop and ask** instead of guessing. Don't invent rules about coins, permissions or money.
4. Look at existing code first and follow its patterns.
5. Check the [lessons learned log](../LESSONS.md) for earlier mistakes in this area. When you discover a bug, encounter a project-specific error, or receive a correction about design, code, or logic, add or update its entry during the same task.

---

## 1. Readability First

### Do
- Use **clear, full names** that say what something is or does.
  - ✅ `correct_pool_total`, `make_pick`, `is_room_owner`, `seconds_until_next_gift`
  - ❌ `wpt`, `pb`, `chk`, `t`, `x`, `data2`
- Write **one idea per line**. Break long expressions into named steps.
- Prefer **simple `if` statements** over clever one-liners.
- Use **early returns** to avoid deep nesting.
- Keep **functions focused** on one job. A function can be long if it reads top to bottom like a story, but split it when it does several unrelated things.
- Name **magic numbers** as constants.
  - ✅ `DAILY_GIFT_COINS = 50`, `MAX_OWNED_ROOMS = 3`
  - ❌ `if count >= 3:`
- Keep the same word for the same thing everywhere: `room`, `prediction`, `answer`, `pick`, `piggy_bank`, `coin_design`. Don't mix `option`/`answer` or `wallet`/`piggy_bank`.
- Use **prediction words, never gambling words**, in code, UI text and docs: `pick` (not bet), `reward` (not payout), `coin_pool` (not pot), `totals` or `ratio` (not odds), `correct_answer` (not winning bet). See `PROJECT-PROTECTION.md` section 3.
- Use **no emojis and no em dashes** in any text players see (UI, API messages, emails, admin area). Use an icon when something needs a picture, and normal punctuation instead of a dash. See `STYLES.md` section 13.

### Don't
- No nested ternaries, chained one-liners, or tricks that need a second read.
- No "code golf" (making code as short as possible).
- No abbreviations except very common ones (`id`, `url`, `api`, `db`).
- No unused code, commented-out code, or "just in case" features.

### Example

❌ Short but hard to read:
```python
def pay(p):
    w=[b for b in p.picks.all() if b.answer_id==p.correct_answer_id];wp=sum(b.amount for b in w);lp=sum(b.amount for b in p.picks.all())-wp
    return {b.user_id:b.amount+b.amount*lp//wp for b in w} if wp else None
```

✅ Longer but clear:
```python
def calculate_rewards(prediction: Prediction) -> dict[int, int]:
    """Return how many coins each correct picker receives (their coins back + share of the other answers' pool)."""
    all_picks = list(prediction.picks.all())
    correct_picks = [pick for pick in all_picks if pick.answer_id == prediction.correct_answer_id]

    correct_pool_total = sum(pick.amount for pick in correct_picks)
    total_coin_pool = sum(pick.amount for pick in all_picks)
    other_pool_total = total_coin_pool - correct_pool_total

    if correct_pool_total == 0:
        # Nobody picked the correct answer. The caller refunds everyone instead.
        return {}

    rewards_by_user_id = {}
    for pick in correct_picks:
        share_of_other_pool = (pick.amount * other_pool_total) // correct_pool_total
        rewards_by_user_id[pick.user_id] = pick.amount + share_of_other_pool

    # Leftover coins from rounding are handled by distribute_rounding_leftovers().
    return rewards_by_user_id
```

---

## 2. Comments and Documentation

- Code should explain **what**. Comments explain **why**.
  - ✅ `# Lock the row so two picks at the same time can't spend the same coins.`
  - ❌ `# add 1 to count`
- Every **service function**, **API endpoint** and **non-obvious component** gets a short docstring or comment saying what it does.
- Explain business rules in comments where they're used, and point to the doc: `# See BACKEND.md section 5: picks rejected after locks_at.`
- Update the `.md` docs when you change a rule, endpoint or table.
- Keep `README.md` up to date with how to run the project.

---

## 3. Project Structure

Follow the folder structures in `FRONTEND.md` and `BACKEND.md`.

- **Organize by feature**, not by file type. Everything about predictions lives in `predictions/` (backend) and `features/predictions/` (frontend).
- One main thing per file. Don't create giant files that hold everything.
- Shared code goes in shared places (`components/`, `hooks/`, a `common/` app), only when it's actually used in 2+ places.
- Don't add abstractions "for the future." Add them when there's a real second use.

---

## 4. Backend Rules (Python, Django, Django Ninja)

### Style and tools
- Python with **type hints** on every function (parameters and return types).
- Formatting and linting with **Ruff** (`ruff format`, `ruff check`).
- Follow **PEP 8** naming: `snake_case` for functions and variables, `PascalCase` for classes, `UPPER_SNAKE_CASE` for constants.

### Layers (keep them separate)
| Layer | File | What goes there |
|---|---|---|
| Models | `models.py` | Tables, fields, constraints. Small helper properties only. |
| Schemas | `schemas.py` | Ninja/Pydantic request and response shapes |
| API | `api.py` | **Thin.** Read the request, check auth, call a service, return a schema. |
| Services | `services.py` | **All business logic**: coins, picks, rewards, permissions |
| Admin | `admin.py` | Admin panel setup |

- **Never put coin or pick logic in `api.py`, models, or the frontend.** Only in services.
- **Admin actions** go through `adminpanel/services.py`, which checks admin rights, does the action through the normal services (e.g. coin adjustments through `piggybank/services.py`) and writes the `AdminAuditLog` row in the same transaction.
- **Emails** are sent only through Django's email system (django-anymail + Brevo) via one helper that checks the daily limit and writes `EmailLog`. Never call the Brevo API directly from features.
- API endpoints should read like a short recipe.

```python
@router.post("/predictions/{prediction_id}/picks", response=PickResponse)
def make_pick_endpoint(request, prediction_id: int, payload: MakePickRequest):
    """Place or add to the current user's pick on a prediction."""
    pick = make_pick(
        user=request.user,
        prediction_id=prediction_id,
        answer_id=payload.answer_id,
        amount=payload.amount,
    )
    return PickResponse.from_pick(pick)
```

### Database and coins
- Every coin change: `transaction.atomic()` + `select_for_update()` + a `CoinLedger` entry. (See `SECURITY.md` section 5.)
- Lock rows in one fixed order: **prediction → room → piggy banks (sorted by user id)**. See `BACKEND.md` section 3.
- Every "check a limit, then save" (room full, owned rooms, AI uses) happens inside a row lock.
- Never call the AI or send email while a transaction holds row locks.
- Coin math is integer math only, multiplying before dividing.
- Use **database constraints** (CHECK, UNIQUE) as a safety net, not only code checks.
- Avoid N+1 queries: use `select_related` and `prefetch_related`.
- Every list endpoint is **paginated**.
- Add **indexes** for fields used in filters and sorting.
- Every model change gets a **migration**. Never edit old migrations that are already deployed.
- Send WebSocket events with `transaction.on_commit()`, so events only go out after data is saved.

### Errors
- Raise clear, specific errors in services (e.g. `NotEnoughCoinsError`, `PredictionLockedError`, `NotRoomModError`).
- Turn them into friendly API errors in one place, with a stable error code the frontend can check (e.g. `"code": "not_enough_coins"`).
- Never return raw error details or stack traces to users.
- Never silently swallow errors (`except: pass` is not allowed).

### Settings
- All config from **environment variables** (`SECRET_KEY`, `DATABASE_URL`, etc.). No hard-coded secrets or URLs.
- Keep settings readable: group them with comments (Database, Auth, CORS, Channels, AI).

---

## 5. Frontend Rules (React, TypeScript, Tailwind)

### Style and tools
- **TypeScript** for all frontend code (`.ts` / `.tsx`). It catches mistakes early and makes code easier to understand and scale.
- **ESLint** + **Prettier** for linting and formatting.
- No `any`. If a type is unknown, describe it or use `unknown` and narrow it.

### Naming
- Components: `PascalCase` (`PredictionCard.tsx`)
- Hooks: `useSomething` (`useRoomSocket.ts`)
- Functions and variables: `camelCase`
- Constants: `UPPER_SNAKE_CASE`
- Boolean names start with `is`, `has`, `can`, `should` (`isLocked`, `canResolve`)

### Components
- **Function components** only.
- Keep components focused. If a component handles data fetching, layout **and** complex logic, split it.
- Props are typed with a clear `Props` type.
- Put complex logic in **custom hooks** or plain helper functions, not inside JSX.
- Avoid deeply nested JSX conditions. Use early returns or small sub-components.

### Data
- Server data through **TanStack Query** (fetching, caching, refetching). Don't copy server data into local state.
- All API calls live in `src/api/`. Components never call `fetch` directly.
- Types for API responses live next to the API functions.
- **The frontend never decides coins, permissions or results.** It only shows what the server says. Hiding a button is for convenience, not security.

### Styling
- Only use the **Tailwind tokens from `STYLES.md`**. No random hex colors or one-off sizes.
- Reuse the core components (`Button`, `Card`, `AnswerBar`...) instead of restyling from scratch.
- If the same long class list shows up 3+ times, make it a component.
- Follow the accessibility rules in `STYLES.md` (contrast, focus, reduced motion).
- Every screen works in the **light and dark themes**. Use the color tokens: they switch by themselves.

### Safety
- Never use `dangerouslySetInnerHTML` for user content.
- No secrets in frontend code or `VITE_` variables.

---

## 6. Scalability

Write code that keeps working as Oinkcast grows from 10 users to 10,000+.

- **Stateless servers:** don't keep important data in server memory. Data lives in PostgreSQL. Temporary messages and the cache (settings, metrics, rate limits) in Redis.
- **Config from environment**, so the same code runs locally, on free hosting and on paid hosting.
- **Paginate** lists, **index** queried fields, avoid N+1 queries.
- **Running totals** (e.g. `Answer.total_coins`) updated in the same transaction as the pick, instead of summing all picks on every page load.
- **Throttle** live updates for busy rooms (e.g. send at most a few totals updates per second per room).
- Slow work (AI, emails) should be easy to move to **Celery** later (🔵 V2): keep it in its own service function.
- Read limits and amounts (daily gift, max coins per pick, member limit, AI daily limit) from **`SystemSettings`** through `get_system_settings()`, managed by the Super Admin. Never hard-code them across files.
- Keep apps loosely connected: one app calls another through its **services**, not by reaching into its models directly when there's business logic involved.

---

## 7. Testing

### Tools
- Backend: **pytest + pytest-django**
- Frontend: **Vitest + React Testing Library**

### What must be tested
- All coin logic: gift, pick, reward, refund, store purchase (🔵 V2).
- Edge cases: double clicks, two requests at once, picks after lock, nobody on the correct answer.
- Permissions: members can't resolve, non-members can't see private rooms.
- The security tests listed in `BACKEND.md` section 10.

### How to write tests
- Test names describe the behavior (and use prediction words, like everything else):
  - ✅ `test_pick_is_rejected_after_prediction_locks`
  - ❌ `test_pick_2`
- Arrange → Act → Assert, with a blank line between each part.
- One behavior per test.
- Use factories or fixtures for test data, not copy-pasted setup.

---

## 8. Security Rules (short version)

Full details in `SECURITY.md`. Always:
- Check permissions on the **server** for every action.
- Validate every input with schemas (lengths, ranges, coin pixel colors).
- Keep secrets in environment variables.
- Treat AI output as untrusted input.
- Never log passwords, tokens, API keys or payment details.

---

## 9. Git and Workflow

- Branch names: `feature/daily-gift`, `fix/pick-after-lock`, `docs/update-hosting`
- **Small commits** that each do one thing.
- Commit messages in the **Conventional Commits** style:
  - `feat: add daily gift collection`
  - `fix: reject picks after lock time`
  - `refactor: move reward math to services`
  - `docs: update DATABASE.md with Report table`
  - `test: add reward rounding tests`
- Small pull requests with a clear description of **what** changed and **why**.
- Never commit `.env`, secrets, or large generated files.

---

## 10. Dependencies

- Prefer Django, React and standard libraries before adding a new package.
- Only add well-known, actively maintained packages.
- Pin versions (`requirements.txt`, `package-lock.json`).
- Explain in the pull request why a new package is needed.

---

## 11. Definition of Done

Before saying a task is finished, check:

- [ ] It only includes features for the **current version**
- [ ] Code is readable: clear names, no clever tricks, comments explain why
- [ ] Business logic is in services, not in API endpoints or the frontend
- [ ] Coin changes use transactions, row locks and ledger entries
- [ ] Permissions are checked on the server
- [ ] Inputs are validated
- [ ] Styling uses only `STYLES.md` tokens and core components, and works in light and dark
- [ ] No emojis or em dashes in text players see
- [ ] Migrations created for model changes
- [ ] Tests added or updated, and all tests pass
- [ ] Linters and formatters pass (Ruff, ESLint, Prettier, TypeScript)
- [ ] Related `.md` docs updated
- [ ] No secrets, debug prints, commented-out code or unused files

---

## 12. Quick Reminder

> **Clear over clever. Readable over short. Safe over fast.**
> If someone new can read the code once and understand it, it's good code.

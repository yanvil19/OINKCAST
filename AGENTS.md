# Repository instructions

## Branch workflow

- At the start of every task and before editing, run `git status --short --branch` to verify the current branch and working tree.
- Never edit, commit, or push changes on `main`. Prefer a dedicated task branch created from `development`. Use `development` directly when the user requests it.
- If you are on `main` or in a detached HEAD state, switch to the appropriate branch before editing. Preserve existing work when switching branches. If you cannot switch safely, pause and tell the user what is blocking the switch.

## Lessons from user corrections

- Whenever the user corrects your work or approach, record the lesson in `md-files/LESSONS.md` during the same task. Follow its recording instructions and update the existing entry if the issue is already documented.
- Keep the lesson log local under `md-files/`. If it is missing from your checkout, tell the user so they can provide the existing log.

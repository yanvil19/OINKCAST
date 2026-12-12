# Oinkcast deployment workflow

Oinkcast uses two long-lived branches. `development` is where changes come together for testing. `main` is the production branch for Cloudflare Pages and Render. GitHub Actions can test the exact commit in a pull request and report the result there.

| Branch | Purpose |
| --- | --- |
| `development` | Combine and test updates before release. |
| `main` | Release the tested changes to [oinkcast.site](https://oinkcast.site/). |

Use short-lived branches such as `fix/room-invite` for individual changes. Open a pull request into `development`, then open a release pull request from `development` into `main` when the combined changes are ready.

## One-time setup

Create `development` from the current `main` if it does not exist yet. Run these commands from the repository root with a clean working tree.

```powershell
git switch main
git pull --ff-only origin main
git switch -c development
git push -u origin development
```

Keep the production branch set to `main` in Cloudflare Pages and Render. When GitHub Actions is configured, run the frontend build and tests and the backend tests on pull requests into both branches. Require the checks on `main` after they appear on a pull request. Run the checks locally until CI is in place.

## Make and test an update

1. Update your local `development` and create a branch for the change.

   ```powershell
   git switch development
   git pull --ff-only origin development
   git switch -c fix/room-invite
   ```

2. Make the change and test the affected flow locally. Run `.\dev` from the repository root to start both apps after the one-time setup. [Local setup](README.md)
3. Run the checks for the code you touched. From `frontend`, run `npm.cmd test` and `npm.cmd run build`. From `backend`, run `.\.venv\Scripts\python.exe -m pytest`. For changes to concurrent picks or coin balances, also run the PostgreSQL-specific tests with a test database. [PostgreSQL test setup](README.md#tests-and-checks)
4. Commit the files for that change, push your branch, then open a pull request into `development`. Review the diff and checks before merging. If a Pages preview is available, use it for visual checks. Test sign-in and live rooms locally or in a separate staging environment with its own API and database.

## Release to production

1. Open a pull request from `development` into `main`. Review the combined diff and check that the full set of changes is ready to ship.
2. Merge the release pull request. Cloudflare Pages builds the frontend from `main`. Render deploys backend changes from `main` when auto-deploy is enabled. The two deployments can finish at different times. [Hosting setup](md-files/HOSTING.md)
3. Check the deployment status in each affected dashboard. Then open [oinkcast.site](https://oinkcast.site/) and try the changed flow. For backend changes, also check [API health](https://api.oinkcast.site/api/health).

For a change that spans the frontend and API, keep the new API compatible with the current frontend. If the new frontend needs an API change before it can work, release the backend first and verify it before updating the frontend. For migrations that alter or remove existing data, test against a separate PostgreSQL database and make a production backup before release.

## Fix a bad release

Use the affected host's deployment history to restore a previous working deployment if necessary. Check any database migrations separately, because restoring an application build leaves the database schema and data as they are. Put the fix or revert into GitHub, and merge `main` back into `development` after a production hotfix so the next release includes it. [Cloudflare Pages rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/) · [Render rollbacks](https://render.com/docs/rollbacks)

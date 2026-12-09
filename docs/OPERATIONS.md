# Operations: releasing, rolling back, monitoring

How the live site is built and deployed, how to release `dev` to production, and what to do when something breaks. Security incidents have their own checklist in [SECURITY.md](SECURITY.md). Background: AGENT_NOTES issues 39, 69 and 87; plan task Q14.

## How the site is hosted

| Part     | Host          | Serves                                         | Configured in                                                                               |
| -------- | ------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Frontend | Netlify       | The built React app (`client/dist`)            | Netlify dashboard (build settings), `client/public/_headers` and `_redirects` (in the repo) |
| API      | Render        | Express (`npm start` → `server/src/server.js`) | Render dashboard (build/start commands, environment variables)                              |
| Database | MongoDB Atlas | Accounts and sessions only                     | Atlas dashboard (users, network access)                                                     |

The browser only talks to Netlify. Netlify forwards `/api/*` to `https://campus-nutrition-app.onrender.com/api/*` (`client/public/_redirects`), so the session cookie stays first-party.

Profiles, schedules, food logs and plans are stored **in each student's browser**, not on the server. The database holds names, emails, password hashes and sessions.

### Branches

| Branch                      | Purpose                                                                        |
| --------------------------- | ------------------------------------------------------------------------------ |
| `agent/*`, feature branches | Work in progress. Reach `dev` by pull request.                                 |
| `dev`                       | Integration and testing. CI runs on every push and pull request.               |
| `main`                      | **Production** and GitHub's default branch. Netlify and Render deploy from it. |

### Settings to confirm in the dashboards

These live outside the repository, so check them once and record the answers here:

- [ ] Netlify: production branch `main`; base directory, build command (`npm run build` from the repo root, or `vite build` in `client/`) and publish directory (`client/dist`).
- [ ] Render: branch `main`; build command `npm ci`; start command `npm start`; health check path `/api/health`.
- [ ] Render and Netlify: **auto-deploy only after CI passes** (Render: "Auto-Deploy: After CI Checks Pass"; Netlify: lock auto-publishing or require checks). Without this, a commit that fails CI can still go live (issue 69).
- [ ] Node version: both read `.nvmrc` (24). Render needs `NODE_VERSION` or `.nvmrc` support enabled.
- [ ] GitHub branch protection for `dev` and `main`: require pull requests, require the CI checks (including "Secret scan"), require review from Code Owners, and no force pushes. Turn on two-factor authentication for the account.

## Environment variables (Render)

Never put these in the repository or in client code. Defaults are in `server/src/config/env.js`.

| Variable                                                        | Production value                               | Notes                                                                     |
| --------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------- |
| `NODE_ENV`                                                      | `production`                                   | Turns on Secure cookies and hides error detail.                           |
| `MONGO_URI`                                                     | Atlas connection string with the database name | Secret.                                                                   |
| `CLIENT_ORIGIN`                                                 | `https://campus-nutrition.netlify.app`         | Exact site origin. Writes from any other origin are refused (issue 91).   |
| `TRUST_PROXY`                                                   | unset (defaults to 1)                          | Proxy hops in front of Express. Confirm from Render logs before changing. |
| `ANTHROPIC_API_KEY`                                             | Console API key, or empty to turn AI off       | Secret. Set a monthly spend limit in the Claude Console.                  |
| `AI_MODEL`                                                      | `claude-sonnet-5-5`                            |                                                                           |
| `AI_DAILY_REQUEST_LIMIT`                                        | `100`                                          | `0` turns AI off without removing the key.                                |
| `AI_TIMEOUT_MS`, `PLAN_MENU_TIMEOUT_MS`, `PLAN_TOTAL_BUDGET_MS` | defaults                                       | See [PLANNER.md](PLANNER.md).                                             |

The client has no environment variables.

## Releasing `dev` to production

1. **Check `dev` is green:** the latest CI run on `dev` passed (both jobs).
2. **Smoke test** `dev` locally at 375 px and 1280 px (AGENT_PLAN section 3, about 10 minutes). Record the result in the release pull request.
3. **Open a pull request from `dev` into `main`.** Title it with the date, for example `Release 2026-12-15`, and list the user-visible changes (the plan's progress log is a good source). Wait for CI.
4. **Merge** with a merge commit (not squash), so `dev` and `main` keep the same history and the next release stays a simple fast-forward.
5. **Tag the release** so it is easy to find and roll back to:
   ```sh
   git fetch origin
   git tag -a v2026.12.15 origin/main -m "Release 2026-12-15"
   git push origin v2026.12.15
   ```
6. **Watch the deploys** in Netlify and Render until both are live, then check the live site:
   - `https://campus-nutrition.netlify.app/api/health` answers `{"status":"ok","database":"connected"}`.
   - Open Dashboard, Campus Dining (pick a school), Log Food (log and undo a common food) and Meal Plan.
   - Sign in with your own account and sign out.
7. If anything is wrong, **roll back first, investigate second** (next section).

Hotfixes: branch from `main`, open a pull request into `main`, then merge `main` back into `dev` so the fix is not lost at the next release.

## Rolling back

Fastest, no code change (minutes):

- **Netlify:** Deploys → choose the last good deploy → "Publish deploy". Then **lock** auto-publishing until the fix is out, or the next push redeploys the broken version.
- **Render:** Events → the last good deploy → "Rollback". Turn off auto-deploy until fixed for the same reason.

Then fix it in git so the next deploy is correct:

```sh
git switch -c hotfix/revert-release origin/main
git revert -m 1 <merge commit of the bad release>
git push -u origin hotfix/revert-release   # open a PR into main
```

No release changes stored data formats or browser storage keys (AGENT_PLAN rule), so rolling back the code never needs a data migration.

## Monitoring (free options)

- **Uptime:** a free monitor (UptimeRobot or Better Stack) on `https://campus-nutrition.netlify.app/api/health` every 5 minutes, alerting your email. A side effect: the pings keep the free Render instance from sleeping during the day, which avoids the cold start (issue 6).
- **Logs:** Render's log stream. Security-relevant lines are JSON; see [SECURITY.md](SECURITY.md) for what to search for. Every response has an `X-Request-Id` header that matches its log line.
- **AI spend:** a monthly limit in the Claude Console, plus `AI_DAILY_REQUEST_LIMIT`.
- **Dependencies:** Dependabot (weekly, after `.github/dependabot.yml` reaches `main`) and `npm audit` in CI.

## Backups (MongoDB Atlas)

The database holds accounts and sessions only. Losing sessions just signs everyone out; losing users means students must sign up again (their logs and plans live in their browsers and are not affected).

- Free (M0) clusters have **no automated backups**. Export the users collection now and then:
  ```sh
  mongodump --uri "$MONGO_URI" --collection users --out backup-$(date +%F)
  ```
  Store the dump somewhere private (it contains emails and password hashes), never in this repository.
- **Restore drill** (do this once so it is known to work): restore the dump into a separate test database with `mongorestore --uri "<test database URI>" backup-<date>`, point a local server at it (`MONGO_URI` in `server/.env`) and sign in with a test account.
- Paid clusters have continuous backups; turn them on if you upgrade.

## Quick reference

| Symptom                                            | First check                                                                                |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Site loads but "waking the server" for a long time | Render cold start (free plan). Ping `/api/health`; consider an uptime monitor.             |
| Sign-in says "could not be verified"               | `CLIENT_ORIGIN` on Render does not exactly match the site's origin.                        |
| `/api/health` shows `"status":"degraded"`          | Atlas: network access list, user password, cluster paused.                                 |
| Dining shows "Dining information is unavailable"   | The school's site changed or is down. Other schools still work; see `diningService` logs.  |
| Old tabs fail to load scripts after a deploy       | Expected: missing build files now return a 404 page (issue 67). A reload fixes it.         |
| Meal Plan never uses AI                            | `ANTHROPIC_API_KEY` unset, `AI_DAILY_REQUEST_LIMIT` reached, or the student is signed out. |

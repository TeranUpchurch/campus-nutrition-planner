# Operations: releasing, rolling back, monitoring

How the live site is built and deployed, how a change reaches production, and what to do when something breaks. Security incidents have their own checklist in [SECURITY.md](SECURITY.md). Background: AGENT_NOTES issues 39, 69 and 87.

## How the site is hosted

| Part     | Host          | Serves                                         | Configured in                                                                               |
| -------- | ------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Frontend | Netlify       | The built React app (`client/dist`)            | Netlify dashboard (build settings), `client/public/_headers` and `_redirects` (in the repo) |
| API      | Render        | Express (`npm start` → `server/src/server.js`) | Render dashboard (build/start commands, environment variables)                              |
| Database | MongoDB Atlas | Accounts, sessions and synced entries          | Atlas dashboard (users, network access)                                                     |

The browser only talks to Netlify. Netlify forwards `/api/*` to `https://campus-nutrition-app.onrender.com/api/*` (`client/public/_redirects`), so the session cookie stays first-party.

Profiles, schedules, food logs and plans are stored **in each student's browser** first. The database holds names, emails, password hashes and sessions and, because device sync is on (`SYNC_ENABLED=true` since 2026-12-16), a copy of each signed-in student's entries (`SyncRecord`, `SyncCounter`; plans are not synced). Guests' entries never leave their browser.

### Branches

| Branch                      | Purpose                                                                        |
| --------------------------- | ------------------------------------------------------------------------------ |
| `agent/*`, feature branches | Work in progress. Reach `main` by pull request; each gets a deploy preview.    |
| `dev`                       | Unused since 2026-12-13; kept in case a staging branch is needed again.        |
| `main`                      | **Production** and GitHub's default branch. Netlify and Render deploy from it. |

### Settings outside the repository

- Netlify builds `main` and publishes `client/dist`; every pull request gets a preview.
- Render builds `main` with `npm ci --ignore-scripts` and starts it with `npm start`.
- GitHub: `main` accepts only pull requests that pass "CI result" (ruleset "Protect main"), with no force pushes or deletion. Dependabot alerts, secret scanning with push protection, and private vulnerability reporting are on.

### Costs and limits

The project uses only free plans that need no card. When one runs out, the service pauses until the next month; it does not bill. Keep it that way: do not add a payment method or upgrade a plan.

| Service        | Free limit                                                                                                                                                                       | What the app uses                                                                                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Render         | 750 instance-hours a month                                                                                                                                                       | About 744 with one service awake all month. **Do not add a second free service.**                                                                                           |
| Netlify        | Accounts from before 2025-09-04: 100 GB and 300 build minutes a month. Newer ones: 300 credits, and each production deploy costs 15 (about 20 merges a month); previews are free | A build takes about 10 seconds. December 2026 had over 40 production deploys without a pause, which points to the older plan; the Billing page in Netlify shows which it is |
| MongoDB Atlas  | 512 MB (M0)                                                                                                                                                                      | Accounts and up to 90 days of synced entries each                                                                                                                           |
| GitHub Actions | Free for public repositories                                                                                                                                                     | Runs on pull requests only                                                                                                                                                  |
| Claude API     | None: it is paid                                                                                                                                                                 | Off. The server has no key                                                                                                                                                  |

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
| `AI_DAILY_REQUEST_LIMIT`                                        | `100`                                          | AI meal plans per day. `0` turns AI plans off without removing the key.   |
| `AI_TIMEOUT_MS`, `PLAN_MENU_TIMEOUT_MS`, `PLAN_TOTAL_BUDGET_MS` | defaults                                       | See [PLANNER.md](PLANNER.md).                                             |
| `AI_LOG_MODEL`                                                  | `claude-haiku-5-5`                             | Model for AI food estimates.                                              |
| `AI_LOG_DAILY_LIMIT`                                            | `100`                                          | AI food estimates per day. `0` turns them off.                            |
| `AI_LOG_TIMEOUT_MS`                                             | default (12000)                                | Time limit for one AI food estimate.                                      |
| `SYNC_ENABLED`                                                  | `true`                                         | Device sync. Anything but `true` turns it off (the default).              |

The client has no environment variables.

## Releasing to production

Every pull request into `main` is a release.

1. **Open the pull request into `main`** and wait for CI. Netlify builds a deploy preview (`deploy-preview-<N>--campus-nutrition.netlify.app`); check the change there at 375 px and 1280 px. Accounts and AI fail on previews (issue 91: the API accepts writes only from the live origin), so check those after the deploy.
2. **Merge** it.
3. **Tag the merge** so it is easy to find and roll back to (add `.2`, `.3` for more releases that day):
   ```sh
   git fetch origin
   git tag v2026.12.15 origin/main
   git push origin v2026.12.15
   ```
4. **Watch the deploys** in Netlify and Render until both are live, then check the live site:
   - `https://campus-nutrition.netlify.app/api/health` answers `{"status":"ok","database":"connected"}`.
   - Open Dashboard, Campus Dining (pick a school), Log Food (log and undo a common food) and Meal Plan.
   - Sign in with your own account and sign out.
5. If anything is wrong, **roll back first, investigate second** (next section).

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

- **Uptime:** an UptimeRobot monitor (free plan, no card; owner's account) checks `https://campus-nutrition-app.onrender.com/api/status` every 5 minutes and emails the owner when it fails. The pings also keep the free Render instance awake, so students never wait for a cold start. Awake all month uses about 744 of Render's 750 free instance-hours, so keep this the account's only free Render service. It calls Render directly, so it uses no Netlify or GitHub allowance.
- **Error tracking:** none beyond the logs (owner decision, 2026-12-17). Every 500 is logged as JSON with its request id, error name and stack.
- **Logs:** Render's log stream. Security-relevant lines are JSON; see [SECURITY.md](SECURITY.md) for what to search for. Every response has an `X-Request-Id` header that matches its log line.
- **AI spend:** a monthly limit in the Claude Console, plus `AI_DAILY_REQUEST_LIMIT` (plans) and `AI_LOG_DAILY_LIMIT` (food estimates).
- **Dependencies:** Dependabot (weekly, after `.github/dependabot.yml` reaches `main`) and `npm audit` in CI.

## Backups (MongoDB Atlas)

The database holds accounts, sessions and synced entries (`syncrecords`, `synccounters`). Losing sessions just signs everyone out. Losing users means students must sign up again. Losing synced entries removes only the server copy: each browser keeps its own entries and sends them again, but a device that never held an entry cannot get it back.

- Free (M0) clusters have **no automated backups**, and the owner chose not to schedule any (2026-12-17): each student's entries also stay in their browser, so a database loss mostly means signing up again. Before any risky database change, export the users and sync collections by hand (sessions need no backup):
  ```sh
  for c in users syncrecords synccounters; do
    mongodump --uri "$MONGO_URI" --collection "$c" --out backup-$(date +%F)
  done
  ```
  Store the dump somewhere private (it contains emails, password hashes and students' health-related entries), never in this repository.
- **Restore drill** (do this once so it is known to work): restore the dump into a separate test database with `mongorestore --uri "<test database URI>" backup-<date>`, point a local server at it (`MONGO_URI` in `server/.env` and `SYNC_ENABLED=true`), sign in with a test account and check its entries appear. Restore `syncrecords` and `synccounters` together: a counter behind its records would hand out sequence numbers devices have already seen.
- Paid clusters have continuous backups; turn them on if you upgrade.

## Quick reference

| Symptom                                            | First check                                                                                                                                         |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site loads but "waking the server" for a long time | Render cold start: the UptimeRobot monitor may be paused. Check it is active and green.                                                             |
| Sign-in says "could not be verified"               | `CLIENT_ORIGIN` on Render does not exactly match the site's origin.                                                                                 |
| `/api/health` shows `"status":"degraded"`          | Atlas: network access list, user password, cluster paused.                                                                                          |
| Dining shows "Dining information is unavailable"   | The school's site changed or is down. Other schools still work; see `diningService` logs.                                                           |
| Old tabs fail to load scripts after a deploy       | Expected: missing build files now return a 404 page (issue 67). A reload fixes it.                                                                  |
| Meal Plan never uses AI                            | `ANTHROPIC_API_KEY` unset, `AI_DAILY_REQUEST_LIMIT` reached, or the student is signed out. `/api/plans/status` shows `{"ai":false}` when AI is off. |

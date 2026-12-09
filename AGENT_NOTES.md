# AGENT_NOTES: troubleshooting findings (read this first)

Written 2026-12-06 by a Claude Code agent. **No source code was changed.** This file is the only addition
(untracked, not committed). It lists every issue found, how it was found, and what was and was not verified,
so a later agent can fix things without re-investigating.

- Repo: https://github.com/TeranUpchurch/campus-nutrition-app (cloned to `D:\campus-nutrition-app`, branch `main`, HEAD `bca4dd9`)
- Live site: https://campus-nutrition.netlify.app/ (Netlify static client; `/api/*` is proxied to Render: https://campus-nutrition-app.onrender.com)
- Stack: npm workspaces (`client` Vite 8 + React 19, `server` Express 5 + Mongoose 9, `shared`), Node 24 pinned.
- The deployed client bundle (`index-DGJoQEVS.js`) has the same hash as a local build of HEAD, so the live client matches `main`.

## What I did on this machine (side effects)

- `git clone` into `D:\campus-nutrition-app`.
- `npm ci --engine-strict=false --no-audit --no-fund` (plain `npm ci` fails, see issue 1). Created `node_modules/` (gitignored).
- `npm run build` created `client/dist/` (gitignored).
- Ran lint, format check and all test suites (results below). `git status` shows only this notes file as untracked.
- Live site: read-only GETs only (`/`, `/login`, `/dining`, `/api/health`, `/api/status`, `/api/dining/*`). No account created, no POSTs, no AI/plan generation calls.
- Not done: I did not run the dev servers (`npm run dev`), because `server/.env` does not exist (needs a MongoDB Atlas URI I do not have), and I did not test signup/login.

## Check results (local, Node v26.13.1, npm 11.20.0)

| Command                                 | Result                                                                                    |
| --------------------------------------- | ----------------------------------------------------------------------------------------- |
| `npm run lint` (client, server, shared) | pass                                                                                      |
| `npm run format:check`                  | **FAIL**: `server/src/services/campusMenuSources.js`                                      |
| `npm run test:food-log`                 | pass (12 client + 1 server)                                                               |
| `npm run test:schedule`                 | pass (7)                                                                                  |
| `npm run test:dining`                   | pass (10)                                                                                 |
| `npm run test:auth`                     | pass (10, 1 skipped: "MongoDB account lifecycle and unique email index" needs a real DB)  |
| `npm run test:planner`                  | pass (8 server tests; the `shared/planner.test.js` and `savedPlans.test.js` part ran too) |
| `npm run build`                         | pass (client builds in about 0.25s, JS 460 kB / 142 kB gzip)                              |

## Status index (generated 2026-12-07 from AGENT_PLAN)

Issue headings below keep the label they were found with. This table is the current status: an issue is **Fixed** when every plan task that lists it is done (✓ in AGENT_PLAN), **Partly fixed** when some are, and **Open** when none are. "Needs owner" means the remaining task waits for an owner decision (copy, policy, a service or a setting). Regenerate it when plan rows change.

Totals: 63 fixed (plus 98 and 99, found and fixed), 1 verified OK, 10 partly fixed, 18 open (all need the owner, or are features), 6 reference notes. What the owner needs to do is listed in AGENT_PLAN section 5b.

| Issue | Title                                                                                                 | Status                                                                                                                               | Plan tasks                      |
| ----- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| 1     | CI has failed on every recent commit (format check)                                                   | Fixed                                                                                                                                | C1, C2                          |
| 2     | CI only runs one of the five test suites                                                              | Fixed                                                                                                                                | C2                              |
| 3     | Node version pin blocks install on this machine                                                       | Fixed                                                                                                                                | C3                              |
| 4     | Rate limiter likely sees every user as one IP behind the proxies                                      | Fixed                                                                                                                                | S1                              |
| 5     | Production auth depends on an exact `CLIENT_ORIGIN` env var on Render                                 | Verified OK (live CORS origin is correct)                                                                                            | -                               |
| 6     | Cold starts and the 10 s client timeout                                                               | Fixed                                                                                                                                | R3, R4                          |
| 7     | UC Davis dining returns an empty menu                                                                 | Fixed                                                                                                                                | Q13, R5                         |
| 8     | Middleware order in `server/src/app.js` (low)                                                         | Fixed (unused form parser removed; per-router parsers kept on purpose)                                                               | -                               |
| 9     | Session lifetime (low)                                                                                | Decided: keep fixed 7-day sessions (simpler, safer on shared computers; 2026-12-09)                                                  | -                               |
| 10    | Housekeeping (low)                                                                                    | Fixed (README); owner: branches and docs/ binaries                                                                                   | -                               |
| 11    | Claude planner may authenticate with the wrong header                                                 | Fixed                                                                                                                                | C4                              |
| 12    | Per-IP limiters share the proxy problem from issue 4                                                  | Fixed                                                                                                                                | S1                              |
| 13    | No rate limiting on public dining and common-food routes                                              | Fixed                                                                                                                                | S16, S6                         |
| 14    | Common-food catalog read synchronously at module load                                                 | Fixed (read after the server starts)                                                                                                 | -                               |
| 15    | Error handler leaks messages and input                                                                | Fixed                                                                                                                                | C5                              |
| 16    | Public `/api/health` exposes uptime and environment                                                   | Fixed                                                                                                                                | R7                              |
| 17    | Hard-coded planning time budgets                                                                      | Fixed                                                                                                                                | R6, R7                          |
| 18    | Dining service details                                                                                | Fixed                                                                                                                                | R5                              |
| 19    | Header search pill is squished on small phones                                                        | Fixed                                                                                                                                | U1                              |
| 20    | Account error popover overlaps page content                                                           | Fixed                                                                                                                                | R4, U2                          |
| 21    | Bottom tab bar is tight on small phones                                                               | Fixed                                                                                                                                | U6                              |
| 22    | Meal Plan page reports layout overflow                                                                | Fixed                                                                                                                                | U7                              |
| 23    | Form controls use different font sizes on mobile                                                      | Fixed                                                                                                                                | U7                              |
| 24    | Whole app is blocked behind the account check                                                         | Parked (owner: R1/R2 not now)                                                                                                        | H5 (open), R1 (open)            |
| 25    | A failed first account check makes signed-in data look gone                                           | Parked (owner: R1/R2 not now)                                                                                                        | R2 (open)                       |
| 26    | Extra background requests on every window focus                                                       | Fixed                                                                                                                                | R3                              |
| 27    | Browser storage growth and multi-tab overwrites                                                       | Mostly fixed (D5 storage-full handling, export, sync); a tiny two-tab race is accepted                                               | D1 (open), D3 (open), D5 (open) |
| 28    | Stored profile is not re-validated when read                                                          | Fixed (D5: profile normalized on read)                                                                                               | D5 (open)                       |
| 29    | Very large page components                                                                            | Fixed                                                                                                                                | U11                             |
| 30    | Client has almost no component or end-to-end tests                                                    | Fixed                                                                                                                                | U10                             |
| 31    | Missing browser security headers on the live site                                                     | Partly fixed (needs owner)                                                                                                           | S11 (open), S2, S3              |
| 32    | Account enumeration and weak password rules                                                           | Partly fixed (S8 meter and common-password list); sign-up enumeration waits on S14 email                                             | S14 (open), S8 (open)           |
| 33    | Login throttling is per IP only, and can lock out everyone                                            | Fixed                                                                                                                                | S1, S15, S4                     |
| 34    | Session management gaps                                                                               | Fixed (S7); a session list and `__Host-` cookie prefix are not planned                                                               | S7 (open)                       |
| 35    | CSRF defence is good but depends on a custom header; plan routes unprotected by the same pattern?     | Fixed                                                                                                                                | S3                              |
| 36    | API caching headers                                                                                   | Fixed (every API router sets Cache-Control)                                                                                          | -                               |
| 37    | AI planner safety and abuse controls                                                                  | Fixed (S9 notice; no name, email, age or weight sent; output validated); limits reset on restart, accepted                           | S9 (open)                       |
| 38    | Allergen and diet handling is conservative, but needs clear disclaimers                               | Fixed (dining sidebar note, plus notes at the label filter and profile restrictions, 2026-12-09)                                     | -                               |
| 39    | Third-party and supply-chain exposure                                                                 | Partly fixed (needs owner)                                                                                                           | C2, S10, S2, S20 (part)         |
| 40    | Every signed-out page load logs a red 401 console error                                               | Fixed                                                                                                                                | S5                              |
| 41    | Every route has the same browser tab title; no focus/announcement on navigation                       | Fixed                                                                                                                                | U4                              |
| 42    | Touch targets below recommended size                                                                  | Fixed                                                                                                                                | U5                              |
| 43    | Very small text                                                                                       | Fixed                                                                                                                                | Q4, U6                          |
| 44    | Theme selector has no visible keyboard focus ring                                                     | Fixed                                                                                                                                | U3                              |
| 45    | Keyboard path is long on every page                                                                   | Fixed                                                                                                                                | U3                              |
| 46    | Offline and slow-network behaviour                                                                    | Parked (owner: offline/PWA not now)                                                                                                  | -                               |
| 47    | Plan generation fires automatically and shares the IP limiter                                         | Fixed                                                                                                                                | R6, S1                          |
| 48    | API robustness results (local fuzzing)                                                                | Fixed                                                                                                                                | C5, S6                          |
| 49    | Signed-in flow results (mocked session)                                                               | Reference (keep these passing)                                                                                                       | -                               |
| 50    | Smaller UX papercuts seen while testing                                                               | Fixed                                                                                                                                | H6, U8                          |
| 51    | "Today" can be an empty dead end late in the day                                                      | Fixed                                                                                                                                | H4                              |
| 52    | Weekly view is calendar-week based, so late-week users see mostly empty days                          | Fixed                                                                                                                                | H4                              |
| 53    | Internal/ops wording shown to end users                                                               | Fixed                                                                                                                                | H4                              |
| 54    | Theme selector takes its own row on phones                                                            | Fixed                                                                                                                                | H9                              |
| 55    | Choosing a school is three steps and relies on typing                                                 | Fixed                                                                                                                                | H2                              |
| 56    | Dining list starts with desserts and has no "for you" ordering                                        | Partly fixed (needs owner)                                                                                                           | H3 (part)                       |
| 57    | Age and sex model gaps                                                                                | Fixed (H8: no Lose weight under 18; Prefer not to say)                                                                               | H8 (open)                       |
| 58    | Sign-up promise vs reality                                                                            | Fixed (H1 copy; follows the sync switch since 2026-12-09)                                                                            | H1 (open)                       |
| 59    | Dependencies: `npm audit` reports 17 advisories (3 critical, 9 high, 5 moderate); all have fixes      | Fixed                                                                                                                                | S12                             |
| 60    | Account pre-hijacking and fake-account risk (no email verification)                                   | Partly fixed (needs owner)                                                                                                           | S13, S14 (open)                 |
| 61    | Name field accepts control characters, bidi overrides and raw HTML                                    | Fixed                                                                                                                                | S13                             |
| 62    | Sessions are unbounded                                                                                | Fixed (S7: 10 sessions per account)                                                                                                  | -                               |
| 63    | Password hashing is correct but CPU/memory heavy                                                      | Fixed                                                                                                                                | S15                             |
| 64    | Unauthenticated callers can force upstream scraping (cache thrash)                                    | Fixed                                                                                                                                | S16                             |
| 65    | `trust proxy` pitfalls to avoid when fixing issue 4                                                   | Reference (design warning)                                                                                                           | -                               |
| 66    | Cookie parsing uses the first `cnp_session` it sees                                                   | Fixed                                                                                                                                | -                               |
| 67    | SPA fallback returns 200 HTML for every path                                                          | Partly fixed (needs owner: security.txt contact)                                                                                     | Q10 (part), S18 (part)          |
| 68    | The Render origin is publicly reachable and bypasses Netlify                                          | Accepted: headers, rate limits and CORS live in Express; a secret proxy header is skipped (a shared secret on two hosts to maintain) | S19 (open)                      |
| 69    | Repository and deploy pipeline hygiene                                                                | Partly fixed (needs owner)                                                                                                           | S20 (part)                      |
| 70    | Shared and public computers keep the previous user's data                                             | Fixed (S17 sign-out dialog)                                                                                                          | S17 (open)                      |
| 71    | Missing security logging, alerting and an incident path                                               | Partly fixed (needs owner)                                                                                                           | Q14 (part), S21                 |
| 72    | AI prompt-injection surface                                                                           | Fixed                                                                                                                                | S22                             |
| 73    | Security checks that PASSED (keep them passing; turn the probes into tests)                           | Fixed                                                                                                                                | S23                             |
| 74    | A malformed or empty API response white-screens the whole app                                         | Fixed                                                                                                                                | Q1                              |
| 75    | Failure messages are missing, misleading or developer-facing                                          | Fixed                                                                                                                                | Q2                              |
| 76    | Light theme fails WCAG AA text contrast                                                               | Fixed                                                                                                                                | Q3                              |
| 77    | The browser/OS "text size" setting is mostly ignored                                                  | Fixed                                                                                                                                | Q4                              |
| 78    | Form error accessibility gaps                                                                         | Fixed                                                                                                                                | Q5                              |
| 79    | No print stylesheet                                                                                   | Fixed                                                                                                                                | Q6                              |
| 80    | No forced-colors / high-contrast support                                                              | Fixed                                                                                                                                | Q7                              |
| 81    | No legal pages, licence or attributions                                                               | Partly: About and attributions (H8), Privacy draft (owner); Terms and a LICENSE need the owner                                       | Q8 (open)                       |
| 82    | Permission and branding risk for scraped dining data                                                  | Partly fixed (needs owner)                                                                                                           | Q9 (part)                       |
| 83    | SEO and link previews: nothing is set                                                                 | Partly fixed (needs owner)                                                                                                           | Q10 (part)                      |
| 84    | Browser support is undefined, and some features will fail on older devices                            | Fixed                                                                                                                                | Q11                             |
| 85    | Date/time zone behaviour (tested in 4 zones)                                                          | Fixed                                                                                                                                | Q12                             |
| 86    | UC Davis returns only 2 menu dates                                                                    | Fixed                                                                                                                                | Q13                             |
| 87    | Operations basics are undocumented or missing                                                         | Partly fixed (needs owner)                                                                                                           | Q14 (part)                      |
| 88    | No in-product help, feedback or "how this works"                                                      | Partly: About and Help (H8); a feedback/report button waits on an inbox the owner owns                                               | Q15 (open), Q8 (open)           |
| 89    | Internationalisation and units                                                                        | Fixed                                                                                                                                | Q16 (part)                      |
| 90    | Resilience and quality checks that PASSED (keep them passing)                                         | Reference (keep these passing)                                                                                                       | -                               |
| 91    | Writes are refused from any origin except CLIENT_ORIGIN, including `vite preview` and deploy previews | Accepted: previews and `vite preview` cannot write to the production API (safer with a public repo, where fork PRs get previews)     | -                               |
| 92    | Nutrient rows used invalid description-list markup                                                    | Fixed                                                                                                                                | -                               |
| 93    | Campus Dining always opened on the first meal                                                         | Fixed                                                                                                                                | -                               |
| 94    | R1 (show the app before the account check) must ship together with R2                                 | Reference (R1 and R2 ship together)                                                                                                  | -                               |
| 95    | Profile radio buttons were invisible in Safari                                                        | Fixed                                                                                                                                | -                               |
| 96    | Testing notes for the next agent                                                                      | Reference                                                                                                                            | -                               |
| 97    | The favicon is still the Vite starter logo                                                            | Proposed: the app's leaf logo (`agent/q10-prerender-favicon`); owner to approve                                                      | -                               |
| 98    | Meal Plan's "Official dining menu" link had no address                                                | Fixed                                                                                                                                | -                               |
| 99    | End-to-end tests needed paid or outside services; accounts and AI plans were untested                 | Fixed                                                                                                                                | -                               |
| 100   | What R1 and R2 would change, measured before building them                                            | Reference (owner decision: options in the issue)                                                                                     | R1, R2                          |

## Issues, most important first

### 1. CI has failed on every recent commit (format check) [confirmed]

- GitHub Actions: the last 5 runs on `main` all `completed/failure`, including the latest hotfix (2 Dec 2026).
- Failing step in the latest run: **"Check formatting"**. `npm run format:check` fails locally the same way on
  `server/src/services/campusMenuSources.js`. Prettier fix: `npx prettier --write server/src/services/campusMenuSources.js`.
- Because the format step fails, the later CI steps ("Test food logging", "Build client") are **skipped**, so CI has not
  been verifying tests or the build. Lint passes.
- Not verified: whether older runs failed for the same reason (only the latest run's steps were inspected).

### 2. CI only runs one of the five test suites [confirmed from `.github/workflows/ci.yml`]

- CI runs lint, `format:check`, `test:food-log`, build. It does **not** run `test:auth`, `test:planner`, `test:dining`,
  `test:schedule`. Those all pass locally but nothing enforces them. Suggest adding them (they are fast, about 2-6 s each).

### 3. Node version pin blocks install on this machine [confirmed]

- `.nvmrc` = `24`, `package.json` `engines.node` = `24.x`, `.npmrc` has `engine-strict=true`.
- This machine has **Node v26.13.1** and no `fnm`/`nvm` installed, so `npm ci` fails with `EBADENGINE`.
  I worked around it with `--engine-strict=false`; everything then passed on Node 26, so the code itself works there.
- Fix options for whoever works on this: install a Node 24 manager (`winget install Schniz.fnm`, as the README says) and run
  `fnm use`, or relax the pin (`24.x` -> `>=24`) if newer Node is acceptable. Not changed.
- Also: `packageManager` pins `npm@11.19.0`, local npm is 11.20.0 (no error seen, just a version difference).

### 4. Rate limiter likely sees every user as one IP behind the proxies [suspected, NOT verified; also a security/DoS risk, see issue 33]

- `server/src/routes/authRoutes.js` uses `express-rate-limit` (20 attempts per 15 min) on `/signup` and `/login`.
  `grep -rn "trust proxy" server/` finds **nothing**: `app.set('trust proxy', ...)` is never set.
- In production, requests arrive through Netlify's proxy and then Render's load balancer, so `req.ip` is probably the
  proxy address for everyone. If so, **all users share one bucket**: 20 login/signup attempts per 15 minutes in total
  for the whole site, after which everyone gets "Too many attempts". `express-rate-limit` v8 also logs an
  `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR` validation error when it sees `X-Forwarded-For` with trust proxy off.
- To verify safely: check the Render logs for that validation error. Do not hammer `/api/auth/login` on the live site.
- Likely fix: set `app.set('trust proxy', <correct hop count>)` in `server/src/app.js` and add a test.

### 5. Production auth depends on an exact `CLIENT_ORIGIN` env var on Render [cannot verify]

- `authRoutes.js` rejects any non-GET request whose `Origin` header is not exactly `env.CLIENT_ORIGIN`
  (default `http://localhost:5173`). In production the browser origin is `https://campus-nutrition.netlify.app`.
  If Render's `CLIENT_ORIGIN` is not set to exactly that (scheme, no trailing slash), signup/login/logout all return 403
  "This request could not be verified". The same variable controls CORS.
- Related: the latest hotfix commit ("signed out upon switching tabs/apps") removed `VITE_API_URL` and changed the client
  to always call same-origin `/api` through Netlify's redirect. If another deployment or preview URL is ever used, its
  origin would also need to match `CLIENT_ORIGIN`.
- Not verified: I cannot see Render's environment. `/api/health` reports `database: connected, environment: production`.
- **Update (2026-12-06):** a read-only request to the live site shows `Access-Control-Allow-Origin: https://campus-nutrition.netlify.app`
  on `/api/health` and `/api/auth/me`, so Render's `CLIENT_ORIGIN` is set to exactly the Netlify origin. The main risk in this issue is therefore resolved; only
  preview/branch deploy URLs (different origins) would still fail auth.

### 6. Cold starts and the 10 s client timeout [suspected, partly observed]

- Production API runs on a Render service (`campus-nutrition-app.onrender.com`). `/api/health` showed `uptime` of
  about 104 s then about 275 s within a few minutes, meaning the process had **just restarted** (free-tier Render sleeps
  after inactivity and restarts on the next request).
- `client/src/services/api.js` sets `timeout: 10000`. A real cold start can take longer, so the first `/auth/me`
  check may time out. In `AuthProvider.jsx` a non-401 failure shows the message "We could not check your account..."
  and leaves `user = null`, so a signed-in user looks signed out until a retry. `refreshSession` also runs on every
  window `focus` event, so each tab switch triggers another `/auth/me` request (and may wake or hit the API).
- Today's calls were fast once warm (`/api/health` 0.17 s). First dining calls were slow: Pacific 7.3 s, UC Davis
  4.4 s, UCLA 4.2 s, Harvard 3.5 s, UT Austin 1.4 s (uncached upstream fetches; menus cache 5 minutes server-side).
- Possible improvements (not made): longer or retrying timeout for the auth check; keep-alive ping; do not clear the
  user on non-401 errors (it currently does not clear an already-set user, only the first check shows an error).

### 7. UC Davis dining returns an empty menu [explained 2026-12-07; see issue 86]

- `GET /api/dining/uc-davis` (date 2026-12-05) returned HTTP 200 with `meals: []` and empty `hours`, response size 544 bytes,
  `stale: false`. The other four schools returned real menus (Pacific 140 kB, UT Austin 310 kB, UCLA 36 kB, Harvard 61 kB).
- Could be a real "no menu published" day or a scraper that no longer matches the source page
  (`https://housing.ucdavis.edu/dining/dining-commons/tercero/`). Only one date and one request tested. Needs checking against
  the source site and `server/src/services/campusMenuSources.js` / its tests. The UI behaviour for an empty menu was not checked.

### 8. Middleware order in `server/src/app.js` (low) [code review]

- `/api/auth` and `/api/plans` routers are mounted **before** the global `express.json({ limit: '16kb' })`; each router
  adds its own parser (8 kb for auth). Works as intended, but the order is easy to break. The global
  `express.urlencoded({ extended: true })` is enabled although no route appears to need form bodies.

### 9. Session lifetime (low) [code review]

- Sessions are fixed at 7 days (`SESSION_MAX_AGE`), no sliding renewal. Users are signed out 7 days after login
  regardless of activity. May or may not be intended.

### 10. Housekeeping (low)

- `docs/` contains about 1.5 MB of binary files with awkward names (`Initial System Design Document (3) (2).pdf`,
  `Senior Project Proposal (1).pptx`, etc.). Not harmful, but they bloat clones and are hard to reference.
- **Status 2026-12-07:** the README points are fixed (it says `cd campus-nutrition-app`, one shell per block). Deleting branches and moving the `docs/` binaries are owner actions (AGENT_PLAN section 5b). **Done 2026-12-07** with the owner's go-ahead: merged `agent/*` branches deleted (`main`, `dev`, `web-server` kept), and the course documents replaced by `docs/REQUIREMENTS.md`.
- **Repository clean-up (2026-12-07, `agent/repo-cleanup`):** history has no secrets or data files; `.gitignore` widened (keys, database dumps, Playwright sign-in state, hosting CLI folders, personal settings); empty placeholder folders, a dead selector and two duplicated snippets removed; README layout matches the tree. Kept on purpose: the course PDFs/PPTX in `docs/` (owner decision), `docs/AI_NUTRITION_PLAN.md` (the original design record; `PLANNER.md` is current), and look-alike helpers that differ on purpose (`formatAmount` rounds to 2 or 4 decimals; the e2e `campusToday` is an independent check of the app's). The old `feat/`, `users/` and `backup/` branches are gone; 13 merged `agent/*` branches remain for the owner to delete.
- README says `cd campus-nutrition-planner` but the repo is named `campus-nutrition-app`; it mixes PowerShell
  (`Copy-Item`) with bash in one block; it references `docs/SETUP.md` (exists).
- Branches: `feat/ai-nutrition-planner` is 2 commits ahead and 10 behind `main` (unmerged work);
  Two `backup/*` branches exist.
- Netlify injects a script (`/.netlify/scripts/hud?variant=public`) into the served HTML that is not in the local build.
  That is Netlify's own, not app code.

### 11. Claude planner may authenticate with the wrong header [suspected, NOT verified]

- `server/src/services/claudePlanner.js:66-67` sends `Authorization: 'Bearer ' + apiKey` with `anthropic-version: '2026-10-21'`.
  Anthropic's documented header for an API key (`ANTHROPIC_API_KEY`) is `x-api-key: <key>`; `Authorization: Bearer` is for
  OAuth tokens. With a normal API key this would likely return 401 and the AI planner would silently fall back or fail.
  `2026-10-21` is a valid version value, but on that version `temperature`/`top_p`/`top_k` return 400, so check the request body has none.
- Not verified (no key, and I did not make AI calls). Fix: use `x-api-key`, or the official `@anthropic-ai/sdk`. Test with one real call.
- Related, same file: the daily and concurrency limits for AI calls are in-memory per process, so they reset on every Render
  restart/cold start and are not shared across instances. A persistent cap (DB counter) would be safer for cost control.

### 12. Per-IP limiters share the proxy problem from issue 4 [suspected]

- `server/src/routes/planningRoutes.js:13` has an IP-keyed limiter (12/min) and `:20` a per-account limiter (30/hour).
  Same missing `trust proxy` caveat: the IP limiter probably buckets all users together in production. Same fix as issue 4.

### 13. No rate limiting on public dining and common-food routes [confirmed from code]

- `server/src/routes/diningRoutes.js` and `commonFoodRoutes.js` have no limiter. Dining routes trigger outbound scrapes of
  5 school sites on cache miss (cached 5 min per school/date, up to 32 entries), so a client cycling dates 1 to 14 days
  and 5 schools can force many upstream fetches and slow responses. Fix: add a modest `express-rate-limit` to `/api/dining`.

### 14. Common-food catalog read synchronously at module load [fixed 2026-12-07]

- `server/src/routes/commonFoodRoutes.js:49` does `readFileSync` of the 3.2 MB `commonFoods.ndjson` and parses it at require time.
  Adds startup time on every Render cold start and holds the parsed data in memory. Acceptable, but async/lazy load would
  shorten cold starts (relates to issue 6).
- **Fixed:** the catalog is read with `fs/promises` on first use (`loadCatalog` in `commonFoodRoutes.js`); `server.js` starts the read right after `listen`. Concurrent searches share one read; a failed read is not cached; a read error is a generic 500 (tests in `server/tests/commonFoods.test.js`). Measured locally: loading the app takes about 100 ms less (1.30-1.40 s vs 1.44-1.54 s; noisy). The bigger cold-start costs are Render waking the instance and Express/Mongoose loading (issue 6).

### 15. Error handler leaks messages and input [confirmed from code, low]

- `server/src/middleware/errorHandler.js` returns `err.message` for all statuses (including 500s) and the stack in development.
  Mongoose `CastError` messages echo user-supplied values. Fix: return a generic message for status >= 500 and for non-`ApiError`
  errors, and log the detail server-side only.

### 16. Public `/api/health` exposes uptime and environment [confirmed, low]

- `server/src/controllers/statusController.js` returns process uptime, `environment` and DB state to anyone. Mildly informative
  to attackers, and the uptime figure made the cold-start behaviour in issue 6 observable. Consider trimming to `{status}` publicly.

### 17. Hard-coded planning time budgets [resolved; checked 2026-12-07]

- `server/src/services/planningService.js` uses fixed 6.5 s and 9 s budgets. Combined with Render cold starts and the client's
  10 s axios timeout (issue 6), AI plans can time out client-side even when the server still succeeds. Make budgets configurable
  and keep them under the client timeout with margin.
- **Status:** the budgets are environment variables (`PLAN_MENU_TIMEOUT_MS` 6.5 s, `PLAN_TOTAL_BUDGET_MS` 9 s, bounded in `config/env.js`) and the client waits 12 s for `/plans/generate`, so the server finishes first with 3 s to spare. Keep `PLAN_TOTAL_BUDGET_MS` below 12 s if it is raised.

### 18. Dining service details [code review, low]

- `server/src/services/diningService.js`: the UCLA and Harvard paths use `fetchDocument` directly and bypass the document
  cache (`cachedDocument`), only the per-menu 5 minute cache applies. `catch {}` in `getDiningMenu` swallows the real upstream
  error with no logging, so issue 7 (empty UC Davis menu) and any scraper breakage are invisible in production logs.
  Fix: log the caught error (school, date, message). Failed fetches also serve stale data for 60 s (`RETRY_DELAY_MS`), good.
- Checked, not an issue: I tried a harness reproducing a rejecting auth check in the planning route (as when MongoDB is down)
  and it returned a clean HTTP 503, not a process crash.

### 19. Header search pill is squished on small phones [confirmed visually, 320 and 375 px]

- `.app__food-search` (`client/src/App.css:120`, mobile overrides at `:277` and `styles/page-theme.css:433`). On phones the
  "Find campus food" text **wraps onto 2 lines at 375 px and 3 lines at 320 px**, making the pill taller than the 46 px
  buttons beside it. At 320 px the round arrow button (`.app__search-arrow`, 34x34) is squeezed into a **narrow oval**
  because it can shrink (no `flex: none`). Below 400 px the search icon is hidden (`page-theme.css:433`), so the pill is just text.
- The header actions row (search, schedule, profile, Sign in) is crowded at 375 px; theme control is not in the mobile header.
- Suggested fix: `.app__food-search span:not(.app__search-arrow) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0 }`,
  `.app__search-arrow { flex: none }`, and/or shorten the label to "Search food" on small screens, or make it an icon-only button under ~400 px.

### 20. Account error popover overlaps page content [confirmed visually]

- When `/auth/me` fails (cold start or API down, see issue 6) the message "We could not check your account..." appears in a
  floating box under the header buttons (`.account-control`, `App.css:~60-120`). On mobile it sits on top of the page
  (covered the "Daily overview" heading on the dashboard) and its line height is loose (about 28 px per line).
  It also shows to signed-out visitors who never tried to sign in. Suggest an inline, dismissible banner, tighter line height,
  and not showing it on the first failed check until a retry has also failed.

### 21. Bottom tab bar is tight on small phones [visual, low]

- `client/src/components/Navbar.css:83-140`: 6 tabs with 10 px labels (9 px under 360 px). At 320 px the active
  "Dashboard" label touches both edges of its highlighted pill. Labels are small for readability. Consider shorter labels
  ("Home", "Plan") or an icon-only active-state under 340 px.

### 22. Meal Plan page reports layout overflow [measured, needs a manual look]

- Using emulated viewports (320, 375, 768, 1280 px) every page had **no horizontal scroll except `/meal-plan`**, where a
  `<label>` and `<select>` end 9 px (320 px), 65 px (768 px) and 53 px (1280 px) past the viewport. This is almost certainly the
  collapsed "Meal timing" section (`.planner__timing label`, `NutritionPlanner.css:113-120`) being laid out off-screen even
  though it is closed, and at 1280 px it produced `scrollWidth 1265 < 1280` so no visible scrollbar. Probably harmless,
  but check with the section opened on a phone and use `[hidden]`/`display:none` when collapsed if it adds scroll.

### 23. Form controls use different font sizes on mobile [visual, low]

- `page-theme.css:411-413` forces inputs/selects to 16 px at <= 700 px (good: prevents iOS zoom), but this makes the Log Food
  date picker and "Choose a meal" select look larger than the surrounding 12-13 px text and labels. Fine to keep, just make
  sure the surrounding label/body sizes feel consistent. The native `<select>` arrow in Log Food looks tighter to the edge than
  the custom chevron used in the Dining school select (inconsistent styling).

### 24. Whole app is blocked behind the account check [confirmed from code, important for UX]

- `client/src/App.jsx:~47-55`: while `loading` is true the app renders only "Opening your planner..." and **nothing else**,
  including public pages (dining, meal plan for guests). `loading` stays true until `GET /auth/me` finishes (success, 401, or the
  10 s axios timeout). With Render cold starts (issue 6) a first visit can show a blank loading screen for 10+ seconds.
- Fix: render the shell and public pages immediately, treat the user as "unknown" until the check ends, and show a small
  "checking account..." chip. Only gate account-only actions. Also retry the check once automatically on a timeout.

### 25. A failed first account check makes signed-in data look gone [confirmed from code, suspected in practice]

- If the first `/auth/me` fails with a non-401 error (cold start, offline), `user` stays `null` (`AuthProvider.jsx:30-38`).
  `App.jsx:67` keys `FoodLogProvider` by `user?.id || 'guest'`, and profile/schedule/plans use `accountStorageKey(...)`, so the app
  switches to the **guest** buckets: a signed-in student sees an empty food log, profile and schedule, and anything they add is
  saved into the guest bucket, not their account. When the next successful check runs the key changes again and the data "comes back".
- Fix: keep the last known user (cache `{id,email}` in `sessionStorage`/`localStorage` as a hint) while the check is unresolved,
  or block saves and show a banner until the session state is known. Add a test for "auth check fails then succeeds".

### 26. Extra background requests on every window focus [confirmed from code, low-medium]

- `AuthProvider.jsx:49` calls `/auth/me` on every window `focus`; `useMealPlan.js:~170-180` re-checks the dining menu
  (`GET /dining/:school`) every 5 minutes **and** on every focus for each saved plan. A student who switches tabs often generates many
  calls to the free Render instance, and this keeps it from sleeping while open (good) but adds load and can trigger the
  client-side error popover (issue 20). Fix: throttle focus checks (for example at most once per 60 s), skip when the page was hidden
  less than N seconds, and use `visibilitychange` instead of `focus`.

### 27. Browser storage growth and multi-tab overwrites [code review, suspected]

- Food log entries, saved plans and snapshots all go to `localStorage` (about 5 MB limit per origin). Each food entry carries a
  full nutrition snapshot and plans store menus, so heavy users can hit the quota; the code does surface write failures
  (`FoodLogProvider.persist`), but there is **no pruning, archive or export**. Fix: cap/trim old saved plans, compress or move to
  IndexedDB, or move to the server sync described in the features section (A).
- `FoodLogProvider` does read-modify-write from React state (`entries`), refreshed only on the `storage` event. Two tabs saving
  at nearly the same time can overwrite each other (last write wins) and drop an entry. Fix: re-read `localStorage` inside
  `persist` before merging, or use a `BroadcastChannel`/versioned writes.

### 28. Stored profile is not re-validated when read [code review, low]

- `useProfile.js:13-21` merges the parsed JSON straight into `PROFILE_EMPTY` without `normalizeProfile` (saving does normalize).
  Hand-edited or older/corrupt localStorage values could flow into goal math (`data/requirements.js`) as strings or NaN.
  Also `saveProfile` updates in-memory state before the write succeeds, so a failed write still looks saved on the page until reload
  (the UI only loses the "Saved" label via `savedAt = null`). Fix: normalize on read; only commit state after a successful write or show the warning.

### 29. Very large page components [fixed 2026-12-07: Log Food, Campus Dining, Profile, Meal Plan]

- `client/src/pages/LogFood.jsx` is **1,175 lines** with about 24 hooks; `CampusDining.jsx` 513, `Profile.jsx` 422,
  `NutritionPlanner.jsx` 427, `useMealPlan.js` 373. These are hard to test and easy to break. Fix: split LogFood into
  search/browse, review form and history components plus a small reducer; move pure logic into `client/src/data/*` with tests.
  Also: no TypeScript or PropTypes, so props are undocumented (consider JSDoc types or a gradual TS migration).
- **Update (U11):** `pages/LogFood.jsx` is 244 lines (from 1,205). Its parts are in `client/src/components/logFood/` (fields, ManualFoodForm, FoodReview, CommonFoodPicker, DiningPicker, EntryDetails, RecentFoods, FoodJournal), and its state is a tested pure reducer, `client/src/data/logFoodState.js`. `CampusDining.jsx` was split the same way on 2026-12-07 (541 -> about 240 lines): `components/campusDining/` holds SchoolPicker, MenuFilters, DiningMenuResults and DiningSidebar; `diningMenuSummary` and `menuDateOptions` in `data/dining.js` are pure and tested; the sorted school list is `DINING_SCHOOL_OPTIONS`. A line comparison showed only prop renames and Prettier re-wrapping (the allergen and data-source text is word-for-word unchanged). `Profile.jsx` (459 -> 165 lines; `components/profile/`, tested `data/profileForm.js`, new e2e for feet/inches/pounds and Clear) and `NutritionPlanner.jsx` (461 -> 41; `components/planner/` DailyMealPlan, PlannedMeal, MealReviewForm, ProjectedDay; tested `data/plannerView.js`) were split the same way on 2026-12-07. The largest files now are `hooks/useMealPlan.js` (381, mostly effects; split only with a reason), `pages/Schedule.jsx` (329) and `pages/LogFood.jsx` (266); none needs splitting now.

### 30. Client has almost no component or end-to-end tests [confirmed]

- Tests cover data modules (`foodLog`, `schedule`, `dining`, `savedPlans`, `accountStorage`) and server/shared logic, but **no React
  component, routing or browser tests**. The mobile layout and auth-flow bugs above would be caught by a few Playwright tests
  (sign-in with the API mocked, log a food, mobile viewport screenshots) plus React Testing Library for providers.
  The `npm run test:*` scripts are also run only partly in CI (issue 2).

## Security review (read-only; nothing exploited, no attacks run against the live site)

### 31. Missing browser security headers on the live site [confirmed with HEAD/GET requests]

- `https://campus-nutrition.netlify.app/` returns only `Strict-Transport-Security`. **Absent:** `Content-Security-Policy`,
  `X-Content-Type-Options: nosniff`, clickjacking protection (`frame-ancestors` / `X-Frame-Options`), `Referrer-Policy`,
  `Permissions-Policy`. API responses (through the Netlify proxy) also lack them; the Express app uses no `helmet`
  (`server/package.json` has no helmet).
- Fix, client: add `client/public/_headers` (Netlify) with `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Frame-Options: DENY` and a CSP. A strict CSP needs care:
  `client/index.html` has an **inline theme script** (needs a hash or move it to a file) and loads CSS from **Fontshare**
  (`api.fontshare.com`, `cdn.fontshare.com`: allow in `style-src`/`font-src` or, better, self-host General Sans, which also removes a third-party
  dependency and a privacy leak of visitors' IPs). Start with `Content-Security-Policy-Report-Only`.
- Fix, server: `app.use(helmet())` (JSON API CSP can be `default-src 'none'`).

### 32. Account enumeration and weak password rules [confirmed from code, low-medium]

- `POST /api/auth/signup` answers **409 "An account with this email already exists"** (`authRoutes.js:~97`), so anyone can test whether an email is
  registered. Login itself is generic (good) and uses a dummy hash to keep timing equal (good). Fix: respond identically ("check your email") once email
  verification exists (notes feature group H), or accept the small leak knowingly.
- Passwords: 12 to 128 characters (good) but no breached-password check. Suggest the HaveIBeenPwned k-anonymity range API (no full hash leaves the server) or a
  small bundled common-password list, plus a strength meter and "show password" (already present) in the UI.

### 33. Login throttling is per IP only, and can lock out everyone [suspected, depends on issue 4]

- `authRoutes.js:49` limits 20 signup/login requests per 15 minutes **per IP key**. Behind Netlify + Render without `trust proxy`, every user may share one key
  (issue 4), so **20 bad requests from anyone lock all users out of signing in for 15 minutes** (a cheap denial of service). Even with correct IP keys, a botnet can
  try one password per account from many IPs because there is no per-account limit.
- Fix: set `trust proxy` correctly; add a second limiter keyed by normalized email (for example 10 failures/hour, with a gentle delay) and only count failed logins
  (`skipSuccessfulRequests: true`); consider a CAPTCHA (Turnstile) after repeated failures; log failures for monitoring.

### 34. Session management gaps [confirmed from code, medium-low]

- Good: 256-bit random tokens, only the SHA-256 hash is stored, HttpOnly + Secure(prod) + SameSite=Lax cookie, TTL index, old session deleted on login, `no-store` on auth responses.
- Gaps: no "sign out of all devices", no list of active sessions, no cap on sessions per user (`Session` collection can grow per login), sessions are **not revoked when a
  password changes** (there is no change-password or reset flow yet), cookie `path: '/api'` is fine but there is no `__Host-` prefix. Fixed 7-day expiry (issue 9).
- Fix: add `DELETE /api/auth/sessions` (all but current), store `userAgent` and `lastUsedAt`, cap sessions per user (for example 10, delete oldest), and revoke all on password change/reset.

### 35. CSRF defence is good but depends on a custom header; plan routes unprotected by the same pattern? [needs checking]

- Auth POSTs require `X-CNP-Request: 1`, JSON content type and a matching `Origin` (good). `/api/plans` is mounted next to it; check that **every state-changing route added later**
  (sync endpoints in the plan) reuses the same guard. Put the guard in shared middleware (`server/src/middleware/`) instead of inside `authRoutes.js` so new routers cannot forget it.
- With SameSite=Lax and JSON-only bodies the current risk is low.

### 36. API caching headers [confirmed, low]

- Auth responses send `Cache-Control: no-store` (good). Other API responses send none; Netlify's edge reports `Cache-Status: ... fwd=miss` and `Netlify-Vary: query`.
  Dining menus (cached 5 minutes server-side) could be sent with `Cache-Control: public, max-age=60, stale-while-revalidate=300` to cut load and cold-start pain;
  anything user-specific (plans, future sync routes) must send `no-store`. Set these explicitly per router so a proxy never caches personal data.

### 37. AI planner safety and abuse controls [code review]

- The planner prompt receives profile data (age, weight, goals, restrictions) and menu items; this is personal/health-adjacent data sent to Anthropic. Add a privacy notice and
  an opt-in toggle (the UI has "Use AI recommendations"; make the consent text explicit), do not send names or emails, and keep logs free of prompt contents.
- Treat model output as untrusted: the planner already validates plans against the menu (`preparePlan`); keep that, and cap output size. In-memory daily limits reset on restart (issue 11).

### 38. Allergen and diet handling is conservative, but needs clear disclaimers [positive finding + gap]

- `shared/planningEligibility.js` requires **positive source labels** for strict restrictions (vegan, halal, kosher, allergen-free) and marks items "unverified" otherwise. This is a good safety design.
- Gaps: the UI should say "labels come from the campus site, always check with dining staff", mark items with unknown allergen data visibly on dining and log pages (not only in the planner),
  and never present estimates as medical advice. Add a disclaimer/consent step at profile setup for weight-loss goals (under-18s and unsafe low calorie targets: enforce a floor).

### 39. Third-party and supply-chain exposure [low]

- Runtime third parties: Fontshare CSS/fonts (above), Anthropic API, school dining sites (scraped). Dependencies are current-major versions; no `npm audit` or Dependabot in CI.
  Add Dependabot/Renovate, `npm audit --omit=dev` in CI, and pin GitHub Actions by SHA. Keep the lockfile committed (it is).
- Scraping school sites: check each site's terms/robots, keep the 10 s timeout and 4 MB cap (present), identify the bot in `User-Agent` with a contact URL (present as `CampusNutritionPlanner/1.0`, add a URL).

## Round 3: findings from new kinds of testing (local API + local client, headless Chrome over CDP)

How: ran the real API locally (dev and production mode, no MongoDB), fuzzed it, built and served the client, then drove it with Chrome DevTools
Protocol: accessibility/tap-target/font audit on 9 routes at 375 px, keyboard Tab-order test, throttled network (fast / slow 4G / slow 3G with CPU slowdown),
offline reload, and **signed-in flows with `/api/auth/me` mocked** (profile form, schedule form, Log Food with edge values, dashboard totals).
Nothing was sent to the live site except the few read-only requests listed earlier.

### 40. Every signed-out page load logs a red 401 console error [confirmed]

- `GET /api/auth/me` returns **401** for guests (`server/src/routes/authRoutes.js:~121`, `middleware/auth.js`). The browser prints "Failed to load resource: 401" on every guest visit
  (and on every window focus, issue 26), which hides real errors in DevTools and in any error monitor (Sentry would count them).
- Fix: make `/me` return `200 {"user": null}` (client `AuthProvider` already treats absence as signed out), or keep 401 but add a distinct lightweight `/api/auth/session` that never errors.
  Keep `createRequireAuth` for protected routes. Update the auth tests.

### 41. Every route has the same browser tab title; no focus/announcement on navigation [confirmed]

- `document.title` is always "Campus Nutrition Planner" (no `document.title` code in `client/src`). Tabs, history and bookmarks cannot be told apart, and screen-reader users get no
  route-change announcement. Fix: small `usePageTitle(info.title)` hook (titles already exist in `PageHeader.jsx` `PAGE_INFO`), and move focus to the `<h1>` / `#main-content` on route change
  (`ScrollToTop` in `App.jsx` is the place). Add `<meta name="description">` and Open Graph tags to `index.html`.

### 42. Touch targets below recommended size [confirmed by measuring at 375 px]

- Smaller than 40 px (WCAG 2.2 minimum is 24 px, Apple/Google guidance 44/48 px): inline text links "Complete profile", "Log food", "Your targets" (about 17 px high),
  "Sign in for AI" (18 px), inline "nutrition profile" / "schedule" links (15 px), dashboard "+" buttons **30x30**, Meal Plan tabs "Today / This week" **38 px** high,
  unit toggles cm / ft-in / kg / lb **25 px** high, Auth tabs **36 px**, "Create an account" / "Sign in" text links 15 px, and the actual radio/checkbox inputs on Profile/Schedule/Meal Plan are **13 px**
  (the labels may be clickable; verify the whole row is). Fix: `min-height: 44px` hit areas (padding or `::after` expansion) for links-as-buttons, 44 px "+" buttons, bigger toggles; make whole option rows clickable.

### 43. Very small text [confirmed]

- Many elements render at **10 px**: bottom-nav labels, "0 foods logged" and "0%" badges, eyebrow labels, footer, "Service online", form hints on login. Aim for a 12 px floor (14 px for body text).
  Define a `--text-xs: 0.75rem` token in `styles/index.css` and replace hard-coded `10px` values (grep `font-size: 10px` and `9px` in `Navbar.css`, `Dashboard.css`, `Auth.css`, `page-theme.css`).

### 44. Theme selector has no visible keyboard focus ring [confirmed]

- Tabbing through the header, "Color theme" (the System/Light/Dark select, `ThemeControl.css`) shows no outline or shadow. All other controls tested had a ring. Fix: `:focus-visible { outline: 2px solid var(--accent-strong); outline-offset: 2px }` globally in `styles/index.css`.

### 45. Keyboard path is long on every page [confirmed, low]

- Header + sidebar make **12 Tab stops** before page content on desktop (a "Skip to content" link exists and works, good). On login/signup there is no skip link and focus wraps through `BODY`.
  Suggest roving focus for the nav (arrow keys), and `aria-current="page"` on the active link (check it is set), and make sure the account error popover is reachable and dismissible with Escape.

### 46. Offline and slow-network behaviour [confirmed]

- Content-visible time on a throttled 375 px profile (this machine, local server): fast 0.29 s; slow 4G + 4x CPU **1.7 s**; slow 3G + 6x CPU **4.7 s**. Transfer is only about 153 KB in 5-6 requests (good), but
  the loading gate (issue 24) and external Fontshare CSS delay first paint. **Offline reload shows the browser's own error page** because there is no service worker (see feature A: PWA).
  Even a basic cached shell + "You are offline, showing your last saved data" would be a big upgrade, since logs/profile are local anyway.

### 47. Plan generation fires automatically and shares the IP limiter [fixed 2026-12-07, R6]

- Just opening the Dashboard (guest or signed in) created saved plans for today and tomorrow in `localStorage` (`cnp.plan.v1...date.2026-12-05/06`), i.e. it calls `POST /api/plans/generate` automatically
  (README: "Opening the Dashboard or Meal Plan starts generation"). `planningRoutes.js` limits **12 requests/min per IP**, and without `trust proxy` (issue 4) that key is shared by all users, so a handful of
  simultaneous visitors can exhaust it and everyone sees plan errors. Combined with the 6.5 s / 9 s budgets and cold starts this is the most likely source of "random" plan failures in production.
- Fix: fix `trust proxy` first; generate lazily (only when the Meal Plan page is opened or the user taps "Plan my day"), cache by `contextKey` server-side for a few minutes, count only non-cached requests against the limiter, and show "plan ready" instead of auto-generating on the dashboard.
- **Fix (R6):** only Meal Plan plans automatically, and only the day on screen (`useMealPlan(..., { automatic })`); the Dashboard never does. The server keeps finished plans for 2 minutes (`server/src/services/planCache.js`, key = SHA-256 of the normalised context, the AI choice and, for AI, the account id); repeats skip the 12/min limiter, which sits behind a 60/min burst limiter. Measured with an e2e test: opening the Dashboard on a Wednesday used to send 5 plan requests (Wed-Sun); now 0, and Meal Plan sends 1. `trust proxy` was fixed earlier (issue 4).
- Still possible later: share in-flight requests (two identical requests at the same moment both plan), and a shared cache store if the API ever runs more than one instance.

### 48. API robustness results (local fuzzing) [mostly positive]

- Good: malformed JSON, wrong content types, NoSQL-style objects (`{"$gt":""}`), `__proto__`/`constructor` school ids, huge/odd `q` values, emoji and NUL bytes, path-traversal-looking dates all returned clean 4xx/200 with no crashes.
  Production mode (`NODE_ENV=production`) hides stack traces; dev mode includes `stack` in JSON (the live site reports `environment: production`, so it is fine there).
- Findings: (a) 404 and 400 bodies **echo the requested path** ("Route not found: GET /api/...") in JSON (harmless with a JSON content type, but avoid reflecting input). (b) `common-foods` search is
  synchronous CPU work over the whole catalog: 300 requests at 30 concurrent gave **p50 55 ms, p95 700 ms** locally on a fast machine, so a free 0.1-CPU Render instance will be much slower and blocks the event loop for other requests
  (auth, plans). Fix: memoize results per normalized query (small LRU), precompute a search index at startup, keep the client debounce (exists in `LogFood.jsx`), add a rate limit (issue 13).
  (c) Correction to issue 36: dining routes **already send `Cache-Control: no-store`** (`diningRoutes.js`); a short public cache would help cold starts but is a deliberate trade-off, not a missing header.

### 49. Signed-in flow results (mocked session) [positive findings, keep these working]

- Profile form validates (age, height 120-230 cm, weight required), saves per account (`cnp.profile.v1.user.<id>`), and dashboard targets update immediately (20-year-old male, 175 cm, 70 kg, moderately active gave 2,633 kcal).
- Schedule form validates end-before-start and 100-character names, saves with a confirmation message ("CS101 added and saved.").
- Log Food: servings of `0`, `-1`, `1e9`, `0.0001`, `99999` and empty were **rejected without writing** to storage; `1.5` and `0.25` saved; dashboard totals matched (2 servings of banana = 244.44 kcal).
  A meal must be picked first: the error "Choose a meal" blocks everything else.
- Not conclusive: a deliberately full `localStorage` did not reproduce a failed save in the test (the write still succeeded), so the quota warning path in `FoodLogProvider` remains untested.

### 50. Smaller UX papercuts seen while testing [low]

- **Log to meal** defaults to "Choose a meal", an extra required step. Default it from the time of day (or from the `?meal=` link) and remember the last choice.
- The schedule form keeps a page-top banner "Check the highlighted fields before saving." even after the specific field message is clear to the user; scroll the first invalid field into view and focus it instead.
- `Add food to Breakfast/Lunch/Dinner/Snacks` icon buttons rely on `aria-label` only; add a visible tooltip/label on desktop.
- Numeric inputs show the browser spinners and accept `e`/`-` keys; use `inputmode="decimal"` and clearer min/max hints (age 14-100 is enforced, but the field hint does not say so before submitting).
- Guests see "Sign in for AI" next to the AI checkbox; make it a visible button and explain what AI does and what data it sees (issue 37).
- The Meal Plan "Meal timing" disclosure and the "Use AI recommendations" checkbox row are tight on mobile (`<=375 px`); give them 44 px rows.
- **Update (2026-12-07):** "Log to meal" is preselected from the time of day or `?meal=` (done earlier). H6 added one-tap logging of recent foods with Undo. Also done 2026-12-07: the Dashboard's meal "Add" buttons show a visible label and are 44 px (they were 30 px icon-only circles, below the tap-target size); the age field shows "14 to 100" as a linked hint; every number field sets `inputMode` (planned servings in Meal Plan was the last one). Measured at 360 px: every Meal Plan control is at least 44 px tall, except the AI checkbox (its whole 44 px label row is the target) and links inside sentences (exempt under WCAG 2.5.8), so the 44 px item is done. Still open: the AI sign-in explanation (copy, owner).

### 51. "Today" can be an empty dead end late in the day [fixed 2026-12-07, H4]

- With a saved profile and school, `/meal-plan` Today showed only "No remaining meals can be planned from the selected date's published menu and your schedule. You can browse dining or log food manually."
  A tired student at night gets no plan and no next step. Fix: when nothing is left today, switch to (or add a primary button for) **tomorrow's plan** ("Plan tomorrow"), and word it positively ("Dining halls are closed for today. Here is tomorrow.").
  Where: `useMealPlan.js`, `NutritionPlanner.jsx`, `shared/planningEligibility.js` (meal windows).
- **Fixed (H4):** an empty Today now shows "Nothing left to plan for today. Meal service may have ended, or your schedule has no free time left." and a **Plan tomorrow** button (`NutritionPlanner.jsx`), which opens tomorrow and plans it. It does not switch automatically, so the student still sees why today is empty. The planner's own note in "Plan notes" is unchanged. Possible follow-up: offer tomorrow on the Dashboard after the last meal (owner wording).
- **Test note:** the e2e server keeps the real clock even when the browser clock is fixed, so e2e tests that need a late-night plan empty the server reply with `route.fetch()` and end with `page.unrouteAll({ behavior: 'ignoreErrors' })`.

### 52. Weekly view is calendar-week based, so late-week users see mostly empty days [fixed 2026-12-07, H4]

- "This week" lists Monday to Sunday of the _current calendar week_. On a Saturday it shows five past days reading "No saved plan for this day." and only one or two future days, with nothing for next week.
  Fix: a rolling "next 7 days" view that hides or collapses past days, with a "Show earlier days" toggle; auto-extend to next week on weekends. Where: `WeeklyMealPlan.jsx`, `shared/planningWeek.js`.
- **Blocked on R6 (found 2026-12-07):** `useMealPlan` generates a plan automatically for every upcoming day in `weekDates(today)` (`automaticPlanDays`). A rolling 7-day window would raise automatic requests to `/api/plans/generate`, and AI calls for signed-in users, from 1-2 to 7 days on weekends. Do R6 (generate on demand, server cache) first.
- **Fixed (H4, after R6):** the week view is a rolling "Next 7 days" (`upcomingDates` in `shared/planningWeek.js`); saved plans load from Monday through today + 6 (`planWindowDates`), and earlier days with a plan are under a collapsed "Earlier this week". Only the day on screen plans automatically, so this adds no requests. e2e covers it: plan Monday, move the clock to Wednesday, reload; the Monday plan is under a collapsed "Earlier this week (1)" without a View day button.

### 53. Internal/ops wording shown to end users [confirmed locally; check production]

- Plan cards say "AI is not configured yet. Your plan was created using the published menu and your nutrition goals." (a server-configuration message), "Menu-based . Calories not published", and "Plan notes (1)".
  Students should never see "not configured". Show nothing when AI is off, or a neutral "Smart suggestions need an account", and explain "Calories not published" as "This school does not publish calories for these foods".
- **Update (H4 part, 2026-12-07):** the "AI is not configured yet" notice is gone; with AI off on the server the plan shows no notice. Plans already saved in a browser keep the old text until they are regenerated (plans are per date, so within a day). "Menu-based", "Calories not published" and "Plan notes" are unchanged: rewording them is copy for the owner.

### 54. Theme selector takes its own row on phones [fixed 2026-12-07, H9]

- On mobile the System/Light/Dark control wraps below the header buttons and uses about 56 px of prime vertical space on every page. Move it into Profile/account settings or a small icon button.
- **Fix (H9):** up to 900 px the theme control is a 44-46 px icon button (the native select sits invisibly on top, so tapping opens the system picker and screen readers still hear "Color theme"). On phones the signed-in name is visually hidden (the initial and tooltip remain), gaps tighten at 360 px, and on tablets the search pill shrinks instead of wrapping. Header at 375 px: 231 -> 175 px. All widths fit one row except signed-in at 320 px, which wraps as a fallback. An e2e test guards it.

### 55. Choosing a school is three steps and relies on typing [fixed 2026-12-07, H2]

- First visit to `/dining`: an empty page ("Find your campus dining"), a text combobox ("Search or select a school"), then a separate "View dining" button (`CampusDining.jsx`). After selection an open suggestion list can linger over the "View dining" button on mobile (seen in a screenshot; may be an artifact of programmatic input, verify manually).
  Fix: show 5 large school cards (logo/name/hall) to tap; select on tap; remember the choice (already stored in `cnp.school.v1`) and preselect it everywhere (Log Food, Meal Plan); consider asking once during onboarding.
- **Fix (H2):** a first visit to Campus Dining shows one large card per school (name and dining hall); one tap loads the menu and saves the choice in `cnp.school.v1` (key unchanged). Choosing from the combobox already loaded the menu without "View dining"; Log Food, Meal Plan and the header date already read the saved school. An e2e test covers tap, storage and the Log Food preselection.

### 56. Dining list starts with desserts and has no "for you" ordering [partly fixed 2026-12-07, H3 part]

- Pacific's brunch list began with m&m's/chocolate chip/snickerdoodle cookies (station order) and every item shows a full nutrition block inline, so the page is very long (140 KB of JSON, hundreds of cards).
  Fix: meal-period tabs, collapsed stations, a "Best for your goals today" and "High protein" shelf, compact cards with calories + protein and an expandable "Nutrition & ingredients" (the label exists), and a sticky filter bar.
- **Update (H3 part):** meal periods are one-tap buttons; with more than 3 stations each collapses to "Station · N items" (open while searching or filtering by label, so results are never hidden); cards are compact (Log beside the name, four macros in one row, serving next to the labels; 388 -> 270 px at 375 px). A test menu with 6 stations of 4 items is 2,424 px tall collapsed. Still open, waiting for owner approval because they steer choices: a "Recommended for you" / high-protein shelf and ordering dessert stations last.

### 58. Sign-up promise vs reality [confirmed copy]

- `/signup` and `/login` say "Your account works across devices. For now, nutrition profiles, schedules, and food logs stay in the browser where you save them." The first sentence is false today and the second removes any reason to register. Until sync exists (Phase D) say plainly "Accounts keep your data separate on shared computers; cloud sync is coming" and keep guest use prominent.

### 57. Age and sex model gaps [code review + form test, safety/inclusion]

- Age input allows **14 to 100**, so minors can choose "Lose weight" and receive deficit targets (the calorie floor of 1200/1500 exists, good). For under-18s use maintain/gain framing only, hide weight-loss goal, add a guardian/health-professional note. Check the legal/age policy for your market (COPPA/GDPR-K for under 13/16).
- Sex is only Female/Male (needed for DRI tables). Add "Prefer not to say / not listed: use an average" with a clear explanation; never show raw BMI, and avoid gendered copy.
- Protein target was 56 g (0.8 g/kg) for an active 70 kg male; fine as a floor, but offer an "active/athlete" protein option and show ranges instead of single numbers.

## Human factors: how a real student uses this, and what that implies (psychology-informed)

### Who uses it, and when

| Persona                                | Situation                                       | What they want in under 10 seconds                  | Biggest risk if the app gets it wrong                                        |
| -------------------------------------- | ----------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------- |
| First-year student, Sunday night       | Lining up for dinner, phone in one hand, hungry | "What should I eat here that is decent?"            | Slow page / blocked loading screen (issue 24), long menu list (56), gives up |
| Athlete or gym-goer                    | Wants protein and calories hit                  | Remaining protein today and the best matching foods | Targets feel generic; needs a one-tap log                                    |
| Vegan / allergy student                | Safety first                                    | Foods that are definitely safe                      | One wrong "safe" claim is a health risk (issue 38); trust loss               |
| Busy commuter / on-campus worker       | Eats between classes                            | Meal that fits a 20-minute window                   | Planner ignores their free time (schedule data is hidden labour)             |
| Student with disordered-eating history | Vulnerable to numbers and streaks               | A tool that does not push restriction               | Calorie counters, red "over" states, streak guilt can do real harm           |
| Casual, curious visitor (guest)        | Opens link from a friend                        | See value before signing up                         | Empty zero-filled dashboard, forced profile first                            |

### The moments that decide whether people come back

1. **First 30 seconds (activation).** Today a guest lands on an all-zero dashboard and a profile prompt: nothing to _do_, nothing rewarding. People judge quickly and leave when the next step is unclear (Hick's law: many choices; Zeigarnik effect: unfinished tasks stick only if progress is visible).
   Recommend: first screen = "Pick your school" (one tap) then "Here is what is good to eat at your dining hall right now" (instant value, no profile needed), then an optional "personalize in 20 seconds" card.
2. **First log (the habit seed).** Fastest path today, measured from the flows: Dashboard + button -> Log Food (meal preselected) -> type search -> tap result -> adjust serving -> Add = about 5 taps plus typing, or from dining ~6 taps plus choosing a meal.
   Target: **2 taps** for recent/frequent foods ("Log again" exists near the top of Log Food but still goes through a review step) and 3 taps from a dining card. Every extra tap loses a measurable share of users (friction compounds).
3. **Day 2-7 (retention).** The reason to return must be present at the right _moment_, not a generic reminder: dining hall opens in 30 minutes, "your usual lunch is on the menu", "you are 30 g short of protein, here are 3 options".
4. **The slump (week 3+).** Logging is boring. Keep value without effort: planning suggestions that work without logging, weekly summary, and forgiving logic (missed days never punished).

### Behavioural-design principles to apply (each maps to tasks in the plan)

- **Defaults beat settings.** Preselect meal by time of day, last-used school, a sensible serving, and show an estimate immediately. Most people never change defaults (issue 50, 55).
- **Reduce choice at the decision point.** On the dining page show 3 to 5 "recommended for you" items first, with the full menu one tap away (Hick's law; paradox of choice). The weekly planner should present one suggested plate with "Swap" rather than a menu of options.
- **Implementation intentions.** Let users attach the log to an existing routine ("After lunch at 1 pm remind me") instead of a vague daily reminder. Offer reminders only with consent and a clear way to snooze or stop.
- **Make progress visible but never punitive.** Use "left today" and soft ranges (for example "on track" band) instead of red when over; avoid streak loss messaging. Celebrate a _return_ ("welcome back") more than a streak.
- **Peak-end and delight.** The end of a logging action should feel good: a calm check animation and a one-line useful feedback ("+22 g protein, nice") rather than a plain text banner.
- **Loss of trust is expensive.** Show data freshness and source ("menu checked 3 min ago", "from the campus site"), explain estimates, and never claim a food is safe unless the label proves it (positive-label rule already exists, issue 38).
- **Fitts's law.** Primary actions should be large, thumb-reachable and near the bottom on phones: sticky "Add to log" bar, 44 px targets (issue 42), no tiny "+" icons.
- **Progressive disclosure.** The profile form (about 15 controls plus 12 restrictions) is a wall. Ask the minimum first (goal + height/weight/age), then offer "refine" cards later (activity, diet, restrictions), showing a live preview of the resulting targets so each answer feels worthwhile (endowed progress).
- **Social and campus context (optional, later).** "Popular at your hall today", friends' shared plates, club challenges; anything social must be opt-in and privacy-safe.
- **Microcopy tone.** Warm, non-judgmental, plain language ("Dining halls are closed, here is tomorrow" not "No remaining meals can be planned..."). Avoid the words "good/bad/cheat/clean".

### Ethical guardrails (non-negotiable for a nutrition product aimed at students)

- **Do not optimise for engagement at the expense of wellbeing.** No guilt notifications, no "you failed" states, no leaderboards on weight or intake, no gamified calorie deficits.
- **Offer a "gentle mode"**: hide calorie numbers and focus on balanced plates, protein, fruit/veg, hydration. Let users choose "show numbers / show only food groups". Provide this at onboarding and in Profile.
- **Safety nets**: enforced calorie floors (exist), no extreme goals, minors protected (issue 57), no "target weight" fixation, and a visible "If food or weight worries you, talk to campus health services or a professional" link plus campus counselling/eating-disorder resources (for example NEDA helpline in the US, verify current details before shipping).
- **Honest uncertainty**: USDA/estimate labels and "unknown" markers must stay visible; never present precise-looking numbers as medical advice.
- **Data dignity**: health-adjacent data stays on device unless the user opts into sync; clear export/delete; no ads or selling data; AI features opt-in (issue 37).

### Friction audit by journey (current state)

| Journey                     | Steps today                                                                                                          | Friction found                                                                                                                                                                                                                              | Better                                                                      |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| See what to eat now (guest) | open site -> wait on loading screen -> dashboard (zeros) -> Dining -> type school -> View dining -> scroll long list | blocked loading (24), empty dashboard, 3-step school pick (55), cookies first (56)                                                                                                                                                          | school cards, instant "good now" shelf                                      |
| Log a usual food            | Dashboard -> + Lunch -> Log page (Recent foods is near the top, good) -> Log again -> review -> Add                  | review step every time, even for an unchanged usual; "Choose a meal" must be picked first (issue 50)                                                                                                                                        | Quick-log chips; 1-tap log with undo; remember meal                         |
| Set targets                 | Profile: ~15 controls, 4 radio groups, 12 checkboxes, 2 unit toggles                                                 | wall of fields; no preview                                                                                                                                                                                                                  | 3 questions first, live target preview                                      |
| Plan tomorrow               | Meal Plan -> Today empty at night -> This week -> scroll past 5 empty days                                           | dead ends (51, 52)                                                                                                                                                                                                                          | auto-advance to tomorrow, rolling week                                      |
| Add class schedule          | Schedule form: name, type, day checkboxes, times, location                                                           | repetitive; mobile keyboard heavy                                                                                                                                                                                                           | templates ("MWF 10:00 class"), tap-to-add on a grid, `.ics` import          |
| Come back next day          | Same as first visit; nothing remembers context                                                                       | no "welcome back", no what-changed                                                                                                                                                                                                          | resume card: today's menu changes, remaining protein                        |
| Sign up                     | Auth tabs -> name, email, password, confirm (4 fields)                                                               | Good: the 12-character rule and "a few memorable words work well" hint are shown up front. Problem: the page says "Your account works across devices" but data stays in the browser (confusing promise, and no benefit to signing up today) | Make the copy honest now; add real sync (Phase D) and then sell the benefit |

### Experiments and measures to add (privacy-friendly)

- Time to first value (landing to first menu visible) and to first log; taps per log; % who set a school, a profile, a first log in the first session; day-1/day-7 return; error and abandonment rate on the profile form.
- Run quick usability sessions with 5 students on phones ("think aloud") before and after Phase U/F; five users find most issues. Record results in this file.
- A/B-test only with consent and without personal data; keep everything aggregate.

## Security round 2: deeper vulnerability hunt (local probes + read-only live checks)

Method (repeatable; scripts in `D:\campus-nutrition-app_work\security\`): `npm audit`; git-history secret scan; static review of every place scraped or user data reaches a URL, the DOM, a query or a model prompt;
`auth_probe.cjs` runs the **real** auth router (production mode) against an in-memory store and tries CSRF, session, input and timing attacks; `plan_probe.cjs` times the planner with worst-case bodies;
a handful of read-only GET/HEAD/OPTIONS requests to the live site and the Render origin (no logins, no writes, no load). **Nothing was exploited on production.**

### 59. Dependencies: `npm audit` reports 17 advisories (3 critical, 9 high, 5 moderate); all have fixes [confirmed]

| Package                                                   | Severity     | Used where                             | Real exposure here                                                                                                                                                                                                                                                                                                                                                                                                                                            | Action                                        |
| --------------------------------------------------------- | ------------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `mongoose` 9.0-9.12.1 (direct)                            | high         | server runtime                         | 6 advisories: prototype pollution via `Schema.prototype.virtual()`, discriminator-key (`__t`) schema-casting bypass, inherited-property overwrite (DoS), `sanitizeFilter`/`sanitizeProjection` bypasses (could expose `select:false` fields such as `passwordHash` if a query ever passes user-built filters). Current code only queries by a validated email string, so exploitability is low today, but sync routes (Phase D) will add user-shaped queries. | upgrade to the patched 9.x, rerun `test:auth` |
| `body-parser` 2.0-2.3 (via Express 5)                     | high         | server runtime                         | DoS with trailing bytes after a compressed body; `express.json` is on every route                                                                                                                                                                                                                                                                                                                                                                             | upgrade Express/body-parser                   |
| `qs` 6.7-6.16                                             | moderate     | server runtime (Express query parsing) | `stringify` DoS (not used on untrusted input)                                                                                                                                                                                                                                                                                                                                                                                                                 | upgrade with Express                          |
| `undici` 7.x                                              | high         | via `cheerio`                          | many advisories, but the server fetches with Node's built-in `fetch`, not cheerio's undici                                                                                                                                                                                                                                                                                                                                                                    | upgrade cheerio                               |
| `react-router`, `react-router-dom` 7.x <= 7.18.4 (direct) | high         | client                                 | advisories are for SSR/turbo-stream paths; this is a pure SPA so low exposure                                                                                                                                                                                                                                                                                                                                                                                 | upgrade anyway                                |
| `follow-redirects` (via axios)                            | high         | client dep tree                        | browsers do not use it                                                                                                                                                                                                                                                                                                                                                                                                                                        | upgrade axios                                 |
| `source-map-js`                                           | high         | build time (Vite/PostCSS)              | not shipped                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `npm audit fix`                               |
| `concurrently` -> `cross-spawn`, `shell-quote`            | **critical** | dev only (`npm run dev`)               | command injection needs attacker-controlled args on the developer machine                                                                                                                                                                                                                                                                                                                                                                                     | upgrade; not a production risk                |

- Fix: one PR "deps: security updates" with `npm audit fix` (review the diff), run all suites + build + smoke test. Add `npm audit --omit=dev --audit-level=high` to CI and Dependabot (plan task S12, S10).

### 60. Account pre-hijacking and fake-account risk (no email verification) [confirmed by probe]

- Anyone can sign up with **someone else's email** and their own password (no verification). The real owner then gets "An account with this email already exists", and there is **no password reset**, so they are locked out of that email.
  Plus-aliases (`alex+1@...`), unlimited and unconfirmed addresses, and Unicode look-alike domains/locals (`аlex@` with a Cyrillic "а") are all accepted, so one person can create unlimited accounts and impersonate lookalikes.
- Fix: email verification before the account becomes active (and before any email-based reset), NFKC-normalize and reject mixed-script/homoglyph emails, optionally strip `+tag` for uniqueness (keep original for delivery), per-IP/ per-domain signup throttle, and delete unverified accounts after 7 days.

### 61. Name field accepts control characters, bidi overrides and raw HTML [confirmed by probe]

- `name` stored `"A\u202Elex\u0000"` (right-to-left override plus a NUL byte) and `"<img src=x onerror=alert(1)>"` verbatim. React escapes output, so there is **no XSS today**, but any future email template, export, admin view, CSV, PDF or `dangerouslySetInnerHTML` would be exposed, and bidi characters can spoof names.
- Fix: server-side normalize (NFC), strip control and bidi-format characters, collapse whitespace, optionally reject `<`/`>`; encode on every non-React output. Add tests.

### 62. Sessions are unbounded [confirmed by probe]

- Every successful login/signup inserts a Session (7 after a few probe logins for one user). An attacker who knows a password, or a user with many devices/bots, grows the collection; TTL cleanup only removes expired ones. Cap per user (for example 10, delete oldest), record last-used, add "sign out everywhere" (see issue 34).

### 63. Password hashing is correct but CPU/memory heavy [measured]

- scrypt `N=32768, r=8, p=3` (matches OWASP's accepted parameter set) costs **about 254 ms CPU and about 32-64 MB per hash** on a fast desktop; 8 concurrent logins took 536 ms wall time. Timing is equalised for known/unknown emails (254 ms vs 251 ms, good, no user enumeration by timing).
- Risk: on a small shared Render instance the same hash can take seconds, and each concurrent hash holds tens of MB (libuv pool of 4 means up to about 128-256 MB at once). A few attackers (or the shared-IP bug, issue 33) can saturate CPU and make the entire API unresponsive. Fix: a small in-process semaphore (max 2 concurrent hashes, queue length cap, otherwise 429/503 "try again"), per-email and per-IP throttles before hashing, and monitor event-loop lag.

### 64. Unauthenticated callers can force upstream scraping (cache thrash) [confirmed from code]

- `diningService.js`: menu cache holds **32 entries** (FIFO eviction) but the key space is 5 schools x 16 dates = **80 keys**; the document cache holds 128. Cycling schools/dates therefore always misses the cache. `GET /api/dining/:school?date=` has no rate limit (issue 13) and `POST /api/plans/generate` also loads a menu for any school/date for unauthenticated users (limit 12/min per IP, shared, issue 4).
- Impact: our server can be driven to hammer school websites (risk of the school blocking the Render IP or complaining), burning free-tier CPU/bandwidth; each fetch can take 1-7 s.
- Fix: raise the cache size to at least 100 with real LRU and TTL, serve-stale-while-revalidate, a global per-host token bucket (for example 30 upstream requests/min per school), reject dates outside the window before any fetch (already done), and add the dining rate limit.

### 65. `trust proxy` pitfalls to avoid when fixing issue 4 [design warning]

- Do **not** use `app.set('trust proxy', true)`: then `X-Forwarded-For` is fully attacker-controlled and every limiter can be bypassed by rotating the header. Use the exact hop count (Render's proxy; Netlify's proxy adds another hop for `/api/*`), then add a test sending spoofed `X-Forwarded-For` values and asserting the limiter key does not change. Right now (trust proxy off) spoofing does not bypass anything, but everyone shares one bucket.

### 66. Cookie parsing uses the first `cnp_session` it sees [confirmed by probe, low]

- **Fixed 2026-12-07:** two or more `cnp_session` cookies now count as signed out (`sessionToken` in `server/src/middleware/auth.js`), so a planted cookie cannot choose the account; sign-in and sign-out revoke every well-formed token the browser sent (`sessionTokens`). Tests in `server/tests/auth.test.js` (they fail on the old code). A `__Secure-` prefix was not added: it would rename the cookie and sign everyone out (owner decision, with S7).
- A request with `cnp_session=junk; cnp_session=<real>` returns 401, while the reverse order works. Cookie-tossing from a sibling host could force logouts; `netlify.app` is on the Public Suffix List so sibling Netlify sites cannot set cookies for this host, which makes it low risk. Hardening: if more than one `cnp_session` is present, treat as invalid and clear it; consider a `__Secure-` prefix.

### 67. SPA fallback returns 200 HTML for every path [confirmed on live site]

- `/.env`, `/.git/config`, `/package.json`, `/robots.txt`, `/.well-known/security.txt`, `/_headers` and `/assets/*.js.map` all return **200 `text/html`** (the app shell, not real files; no source maps are shipped: bundle has no `sourceMappingURL`). It is not a leak, but scanners will report false positives, search engines see soft 404s, and a stale tab after a deploy requesting a removed hashed asset gets HTML instead of JS ("Unexpected token <").
- **Update 2026-12-07:** `/.env`, `/.git/*` and `/package.json` now get the real 404 page in `_redirects`, before the app fallback (tested in `client/src/deployConfig.test.js`, which also checks no 404 rule covers an app route). Unknown app routes now show "There is no page at this address" with a Dashboard link (it said "This screen is coming soon") and add `<meta name="robots" content="noindex">` while shown, so search engines drop them even though Netlify answers 200 (`client/src/pages/NotFound.jsx`, replaces `PlaceholderPage`). A real 404 status for unknown routes would need every route listed in `_redirects` and cannot be tested before deploy, so it was left out. Still open: `security.txt` needs a contact address from the owner.
- Fix: real `robots.txt` and `/.well-known/security.txt` (contact email, policy URL) in `client/public/`; in `_redirects` serve a real 404 for `/assets/*` and dotfiles (`/assets/* /404.html 404` before the catch-all), and return a 404 status page for unknown client routes (the `PlaceholderPage` "Not Found" renders with HTTP 200).

### 68. The Render origin is publicly reachable and bypasses Netlify [confirmed]

- **Update 2026-12-07:** the root now answers only `{ "message": "API is running." }` (no endpoint list; test in `server/tests/app.test.js`). The secret header is still the owner's call (AGENT_PLAN 5b).
- `https://campus-nutrition-app.onrender.com/` answers directly with a JSON index. Anything done only at Netlify (headers in `_headers`, redirects) does not protect direct API calls, so **security headers, rate limits and CORS must live in Express** (helmet, issue 31). CORS itself behaved correctly (below). Optional hardening: have the Netlify proxy add a secret header (`netlify.toml` redirect `headers`) that Express requires for non-GET requests, so that only the site (and not arbitrary scripts or bots) can use the write endpoints; rotate it like a secret. Trim the root JSON that lists endpoints.

### 69. Repository and deploy pipeline hygiene [confirmed via GitHub API; needs the user]

- Repo is **private on a free plan**: branch protection and secret scanning/push protection are unavailable (`403 Upgrade to GitHub Pro or make this repository public`). So `main` can be pushed to directly, force-pushed, and CI failures (issue 1) do not block anything. If Render/Netlify auto-deploy from `main`, a broken push goes straight to production.
- Fix options: make deploys wait for CI ("Auto-deploy: after CI checks pass" in Render; Netlify deploy only on passing checks), turn on 2FA for all collaborators, keep a local pre-push hook that runs lint/format/tests, consider GitHub Pro or a public repo for protections, add `CODEOWNERS`, and add `gitleaks` to CI.
- **Update 2026-12-07:** CI installs with `npm ci --ignore-scripts`. The lockfile has one package with an install script (`fsevents`, macOS-only and optional), and the workspaces have no `install`/`prepare` scripts, so nothing is lost; checked with a clean `npm ci --ignore-scripts` then lint, tests, build and Chrome e2e. Render's build command still runs plain `npm ci` (owner setting, AGENT_PLAN 5b).
- Workflow is least-privilege (`permissions: contents: read`, no `pull_request_target`) which is good. Actions are pinned by tag, not commit SHA; `npm ci` runs dependency lifecycle scripts (consider `npm ci --ignore-scripts` if nothing needs them, then test the build). There is no Dependabot (issue 39).

### 70. Shared and public computers keep the previous user's data [confirmed from code and storage keys]

- Sign out only clears the session cookie. Profile (age, sex, height, weight, goal, allergies), food log, schedule and plans stay in `localStorage` under `cnp.*.user.<id>` and are readable by the next person on a lab/library PC or by any browser extension. Guest data is always readable. For a campus audience (shared computers are common) this is a real privacy issue.
- Fix: on sign out ask "Remove my data from this browser?" (default yes on shared devices), a "This is a shared computer" toggle at sign-in that keeps data in memory/sessionStorage only, and never keep health data unencrypted in localStorage once server sync exists (keep a small offline cache keyed to the session, cleared on sign out). Mention in the privacy notice.

### 71. Missing security logging, alerting and an incident path [confirmed]

- Auth failures, 429s, validation rejections and CSRF 403s are not logged (only 500s, and `console.error` of the error name); no request IDs, no alert if login failures spike, no way to tell if the shared limiter is tripping. Add structured logs (request id, route, status, hashed client key; never passwords, emails or health data), a failure counter, and a one-page incident checklist (rotate `ANTHROPIC_API_KEY`, `MONGO_URI` password, invalidate sessions by dropping the Session collection). Publish `security.txt` (issue 67) and a disclosure contact.

### 72. AI prompt-injection surface [code review; verify with a test]

- Dish names and ingredient text scraped from school sites (third-party content) are placed in the Claude prompt. A malicious or accidentally odd menu item ("Ignore previous instructions...") must not be able to change behaviour. Mitigations present: the model only _selects_ from menu ids and the result is applied through `applyAISelections` against the prepared menu. Verify with a unit test that unknown ids, repeated ids, huge servings and extra fields are ignored, that system instructions are in the system prompt (not concatenated with menu text), that menu text is length-capped and delimited, and that notices shown to users never echo model text.

### 73. Security checks that PASSED (keep them passing; turn the probes into tests)

- Cookie: `HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=7d`. Session token 256-bit, only the SHA-256 hash stored; `Cache-Control: no-store` on auth.
- CSRF/origin guard rejected: `text/plain` and form bodies, missing custom header, header value `0`, evil `Origin`, `Origin: null`, logout and DELETE/PUT without the header. Missing `Origin` with the custom header is accepted (non-browser clients), which is fine.
- Forged 43-character cookie -> 401; mass-assignment fields (`isAdmin`, `_id`, `passwordHash`, `role`) were ignored (stored keys: `name,email,passwordHash,_id`); `__proto__` body ignored; 3,500-deep JSON -> 400; 9 kB body -> 413; 129-char password -> 400; array email -> 400; newline/`a@b@c` emails -> 400; emails trimmed and lower-cased (duplicate detection works).
- Live CORS preflight from `https://evil.example` returned `Access-Control-Allow-Origin: https://campus-nutrition.netlify.app` (the allowed origin, not reflected), credentials true. `TRACE` -> 405. No source maps shipped. Production error bodies hide stacks.
- Scraped links are same-origin checked (`safeLink`, `safeDetailLink` in `bonAppetitParser.js`/`campusMenuSources.js`); external links use `rel="noreferrer"`; there is no `dangerouslySetInnerHTML`/`innerHTML`; `eval`/`new Function` not used.
- Git history (42 commits): no API keys, connection strings or real passwords found (only `.env.example` placeholders and test fixtures). `.env` files are ignored.
- Planner request limits: 96 kB body cap, at most 100 events / 250 logs and strict validation; worst-case planning measured about 4-50 ms CPU per request locally. AI path requires authentication.

## Beyond security and UX: what a good nutrition website also needs (round 5, new kinds of testing)

New tests this round (local API + local client, headless Chrome over CDP; scripts in `D:\campus-nutrition-app_work\test-scripts\extra.mjs`, modes `contrast structure textscale media vitals corrupt apifail api2 davis double tz`):
colour-contrast maths in both themes, page structure/landmarks/ARIA, browser text-size scaling (root font 200%), forced-colors / reduced-motion / print emulation, Web Vitals and CPU throttling,
**15 corrupted-localStorage cases**, **API failure injection** (500, refused, 429, HTML-instead-of-JSON, hang, empty menu), double-submit, odd URLs, and 4 time zones. Plus static checks for legal files, browser-support features and meta tags.

### 74. A malformed or empty API response white-screens the whole app [confirmed by failure injection, important]

- There is **no React error boundary** (`ErrorBoundary`/`errorElement` do not exist in `client/src`). When `/api/dining/:school` returns `"availableDates": []` the Dining page throws `RangeError: Invalid time value`; when it returns an HTML page with status 200 (what a proxy or a waking Render instance can do) it throws `TypeError: Cannot read properties of undefined (reading '0')`.
  In both cases the **entire app unmounts**: blank page, no navigation, no message (page text was empty in the test).
- Today's real responses are fine (UC Davis, UT Austin, UCLA and Harvard all render), but any scraper regression that yields no dates would blank the site for that school's users.
- Fix: (1) a top-level `ErrorBoundary` plus one per route with a friendly "Something went wrong. Reload / Go to dashboard" screen and an error report hook; (2) validate API responses at the boundary (small shape guards or Zod in `client/src/services/dining.js` and `planning.js`: arrays default to `[]`, dates verified before `new Date`/`Intl`); (3) make the scrapers return at least today's date; (4) add tests that feed these exact payloads. This is a core-stability task (plan Q1).

### 75. Failure messages are missing, misleading or developer-facing [confirmed by failure injection]

| Failure injected     | Dining page                                                                                | Meal Plan (with profile)                                                                                 | Log Food search                             |
| -------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| HTTP 500 JSON        | "Dining information is unavailable"                                                        | raw server text (`boom`)                                                                                 | "Common foods are temporarily unavailable." |
| Network refused      | same                                                                                       | **"Network error — is the API running on port 5000?"** (developer text, `client/src/services/api.js:30`) | same                                        |
| 429 rate limited     | same generic text (does not say "wait a minute")                                           | server text shown (good)                                                                                 | same generic text                           |
| HTML with status 200 | **crash (issue 74)**                                                                       | **no message at all**                                                                                    | no message                                  |
| Request hangs        | **no indicator and no error even after 13 s** (axios timeout is 10 s but nothing is shown) | "Updating this day... Stop" forever, no timeout message                                                  | error text eventually                       |

- Fix: one shared error-state component with plain-language messages by class (offline, server busy, slow, rate limited with the wait time, unexpected), always with a **Try again** button and a link to dining sites; never show port numbers or raw server text; convert 10 s timeouts into a visible "This is taking longer than usual" state; treat non-JSON 200 as an error (check `content-type`).

### 76. Light theme fails WCAG AA text contrast [confirmed by computed-colour audit]

- Light theme `--muted: #6f7778` (`styles/index.css:6`) on the cream surfaces gives about **3.94:1** (AA needs 4.5:1 for normal text). Failing text per page: page descriptions, "Campus Nutrition Planner" caption, "Service online", "0 foods logged", "0%" badges (3.52:1), schedule hints, login helper text (3 to 7 styles per page, up to 25 elements). **The dark theme passed on all six pages (0 failures).**
- Fix: darken the light `--muted` to about `#5b6465` (check >= 4.5:1 on every surface token it is used on), re-run the contrast script, and add the contrast check to the e2e suite.

### 77. The browser/OS "text size" setting is mostly ignored [fixed 2026-12-07, Q4]

- With the root font size set to 200% (what a large-text accessibility setting does) only **0 to 6%** of text scaled, because about 210 `font-size` declarations use `px` against only 58 using `rem`. Pinch-zoom still works, but users who rely on system font size (iOS Dynamic Type, Android font scale, desktop "make text bigger") get no benefit. Layout did not overflow or clip when scaled, which is a good sign that converting is safe.
- Fix: codemod `px` font sizes to `rem` (16 px = 1 rem) across `client/src/**/*.css`, keep 12 px (0.75rem) as the minimum (issue 43), then verify with `extra.mjs textscale` and screenshots at 100% and 200%.
- **Fix (Q4):** all 133 remaining px `font-size` values are rem (16 px = 1 rem; same look at the default size; 0.75rem floor kept). At a 200% root size, average text size doubles on every page (before: 0-6% of text scaled). One overflow appeared at 200% on a phone (the Log Food source toggle); its options now move to a second row instead. e2e checks 7 pages at 375 px and 200%.

### 78. Form error accessibility gaps [confirmed]

- Profile validation renders four `role="alert"` messages (good) but the inputs have no `aria-invalid` and no `aria-describedby` link to their message, and **focus is not moved to the first error** after a failed submit (it stays on the button/body). Sign-in/sign-up inputs report `aria-invalid="false"` with nothing linked. The dashboard has no live region for changing totals; the schedule page has 1, Log Food 2.
- Fix: for each field, set `aria-invalid` and `aria-describedby="<field>-error"`, focus the first invalid field (or an error summary) on submit, use `role="status"` for non-blocking confirmations ("Banana added to lunch"), and label required fields.
- Also: login/signup list headings as `h2` then `h1` (order "21"); put the `h1` first.

### 79. No print stylesheet [confirmed]

- Printing the dashboard produced 3 pages with the fixed side/bottom navigation still rendered (`position: fixed`), and there are **zero `@media print` rules**. Students will want to print or save "my week of meals" as a PDF.
- Fix: print CSS (hide nav/header actions/footer, black on white, no shadows, avoid page breaks inside cards) and a visible "Print / Save as PDF" button on Meal Plan (also fits plan group E "share/export").

### 80. No forced-colors / high-contrast support [confirmed by grep]

- There are no `forced-colors` or `prefers-contrast` rules. Controls drawn with `background` or `box-shadow` only (pills, toggles, focus states) can lose their boundaries in Windows High Contrast. Fix: add `@media (forced-colors: active)` with `border: 1px solid ButtonText`, `outline: 2px solid Highlight` for focus/selected states and verify with emulation (screenshot saved at `shots\x_forced.png`). Reduced motion: no animations were running when emulated (good).

### 81. No legal pages, licence or attributions [confirmed: no such files or routes]

- Missing: Privacy Policy, Terms of Use, a storage/cookie notice, a health disclaimer page, a `LICENSE` file (code is "all rights reserved" by default, `package.json` has no `license`, and collaborators' rights are undefined), a contact/support address, and an attributions page.
- Needed because the site handles **health-adjacent data** and **accounts** (and possibly minors): what is stored where, retention, deletion, AI processing by Anthropic, and who to contact. Attributions to list: USDA FoodData Central FNDDS (CC0, credit is courteous), each school's dining site as data source, General Sans (Fontshare/ITF Free Font License), the Paperpillar Figma kit referenced in the README (check its licence allows a public product). Draft with a lawyer or university counsel; the agent should draft templates only and mark them "needs legal review".
- Consider age rules (under-13 COPPA, 13-15 in some jurisdictions; age field allows 14 to 100), CCPA/CPRA and GDPR if EU students use it, and state health-data privacy laws.

### 82. Permission and branding risk for scraped dining data [needs the user]

- Menus come from five school/dining sites by scraping HTML/JSON (Bon Appetit for Pacific, UT Austin feed, UC Davis, UCLA, Harvard). No agreements, no `robots.txt`/terms review is recorded. Risks: blocked IP, takedown, inaccurate allergen information attributed to the school, use of school names and (if added) logos.
- Actions: record each source's terms and robots rules in `docs/DATA_SOURCES.md`, ask each dining office for permission or an official feed, add "Not affiliated with or endorsed by <school>" and "Menus and nutrition may change; confirm allergens with dining staff" text, avoid logos, and send a descriptive `User-Agent` with a contact URL (issue 39).
- **Update (Q9 part, 2026-12-07):** `docs/DATA_SOURCES.md` records every host fetched, its `robots.txt` (none blocks the menu pages; UT Austin and Harvard FoodPro have none; `www.dining.harvard.edu` answers non-browser clients with a CDN 403, but only students' links point there), caching, and what to do if a school asks us to stop. The server now sends `User-Agent: CampusNutritionPlanner/1.0 (+https://campus-nutrition.netlify.app)` (tested). Still the owner's: terms review, asking dining offices, and approving the proposed "not affiliated" and allergen wording in that doc.

### 83. SEO and link previews: nothing is set [mostly fixed 2026-12-07, Q10 part]

- `<head>` has only charset, viewport, theme-color and one generic title: no meta description, Open Graph/Twitter card, canonical URL, `robots.txt`, `sitemap.xml`, or structured data, and the served HTML body is an empty `<div id="root">` (crawlers and chat apps that do not run JavaScript see nothing). Pasting the link into a group chat shows a bare URL.
- Opportunity: per-school public pages ("University of the Pacific dining menu today, with nutrition") are a natural discovery channel. Plan: meta + OG tags now, real `robots.txt`/`sitemap.xml` (issue 67), and prerender key public routes (for example `vite-ssg` or Netlify prerendering) so they are crawlable.
- **Update (Q10):** description, Open Graph and Twitter tags were added earlier; now also a canonical link and `og:url` that follow the current page, a per-page `og:title`, a 1200x630 `og-image.png` (regenerate with `node scripts/og-image.mjs`), `sitemap.xml` and a `Sitemap:` line in `robots.txt`. Still open: prerendering (the served HTML body is still empty, so chat apps see only the home-page tags) and structured data. Prerendering changes the build and hosting, so it waits for a decision.

### 84. Browser support is undefined, and some features will fail on older devices [confirmed by grep]

- Used without fallback: CSS `:has()` (23 places, including the mobile header layout) needs Safari 15.4 / Chrome 105 / **Firefox 121**; `Array.prototype.toSorted` (Safari 16, Chrome 110), `structuredClone`, `Object.hasOwn`, and `crypto.randomUUID()` (4 uses, including saving a food and signing in) needs a **secure context** (HTTPS or localhost) and Safari 15.4+. On an unsupported browser saving a log entry throws and nothing is saved.
- `100vh` appears 4 times (only one `100dvh`), so on phones the layout jumps when the address bar collapses. The viewport meta has no `viewport-fit=cover`, so `env(safe-area-inset-*)` is 0 once this is installed as a home-screen app (PWA).
- Fix: declare the support policy (`browserslist` and docs), feature-detect with a friendly "Please update your browser" notice, replace `crypto.randomUUID` with a small helper that falls back to `getRandomValues`, use `dvh` with a `vh` fallback, add `viewport-fit=cover` when the PWA is built, and test in Firefox and WebKit (Playwright) as well as Chromium.

### 85. Date/time zone behaviour (tested in 4 zones) [fixed 2026-12-07, Q12]

- "Today" is always the campus time zone of the chosen school: Log Food defaulted to 2026-12-05 in Auckland, Los Angeles, Kolkata and New York while the device date was already 12-06 in three of them. That is right for people on campus. Gap: **before any school is chosen the default is Pacific time**, so an East-coast guest logging after 9 PM Eastern gets yesterday's date by default. Ask for the school (or use the device zone) before logging, and show the date being used next to the log form.
- Also: URLs are case-sensitive (`/PROFILE` shows "Page not found"; `/profile/` works). Redirect case variants.
- **Fix (Q12):** before a school is saved, "today" (log date, header date, future-date check) follows the device's time zone; with a school saved it is still campus time. Unit test in 4 zones; e2e in New York at 12:30 am. Paths with the wrong case or a trailing slash redirect to the real address, keeping the query. Finding: React Router already matched `/PROFILE` case-insensitively, so it showed the Profile page under a "Page not found" title (the header compares exact paths); the redirect now runs before any matching.

### 86. UC Davis returns only 2 menu dates [explained and improved 2026-12-07]

- The UC Davis response had `availableDates` for Dec 4 and 5 only (other schools list 8 days) and `meals: []` today, so students cannot plan tomorrow there. Check whether the source only publishes the current day or the parser only reads part of the page.
- **Resolution (Q13):** the parser was correct. The source page (Tercero) publishes only the **current Sunday-Saturday week**, and this dining commons posts **no weekend items**, so late in the week few dates remain and weekend days are empty (checked against the live page on 2026-12-06: Mon-Fri had 25-30 items per meal, Sat/Sun none; the `/dining/menus/...` URL redirects to the same page and there is no next-week link). The parser now offers only days with published items, the empty-day message already reads "No menu published for this date", and a synthetic fixture (`server/tests/fixtures/davis-week.html`) covers parsing. More dates would need another source from UC Davis (for example an official menu API), which does not appear to exist publicly.

### 87. Operations basics are undocumented or missing [confirmed from repo/docs]

- No uptime monitor or status page (also a way to keep the free Render instance warm), no error tracking, no documented backup/restore for MongoDB Atlas (verify the free M0 tier's backup limits), no `docs/DEPLOY.md` listing Render and Netlify environment variables and build settings, no staging or preview environment, no rollback procedure, no spending limit documented for the Claude API, no changelog or version tags, no incident runbook (issue 71).
- Fix: write `docs/OPERATIONS.md` (deploy, rollback, env vars, backups, monitoring, on-call checklist), set an Anthropic spend limit in the console, add UptimeRobot/Better Stack (free) with a `/api/status` check, and tag releases.

### 88. No in-product help, feedback or "how this works" [confirmed]

- There is no About, FAQ, "How your targets are calculated" explanation (formulas and DRI sources are in code comments and README only), data-sources page, feedback form, or "Report wrong menu or nutrition data" action. These build trust for a health tool and are the cheapest way to hear about scraper breakage (issues 7, 86).
- Fix: small `/about` and `/help` routes with plain-language explanations, a floating "Feedback" button that opens a mailto or form, and a "Report a problem with this food" link on every dining and common-food card.

### 89. Internationalisation and units [low]

- Metric/imperial toggles exist for height and weight (good), but dates/numbers are hard-coded to `en-US`, copy is English-only and uses US conventions; international students may want kg/cm defaults and other languages. Keep strings in one module so translation is possible later and use `Intl` with the user's locale for dates/numbers where the campus zone is not needed.
- **Update (Q16 done, 2026-12-07):** app text has a catalog, `client/src/i18n/en.js`, read with `t(key, params)` from `client/src/i18n/index.js`. Plurals use `Intl.PluralRules` for `DISPLAY_LOCALE` and numbers in messages use `formatNumber`, so "1,200 events" is formatted like other numbers. Moved word for word: navigation labels, page titles and descriptions, the not-found page, the toast, Log Food's change messages and all 11 hand-written count plurals ("1 item" / "2 items"). Health, allergen and data-source wording was deliberately left in its components until the owner reviews it (Phase H). Convention: new or changed text goes in the catalog; older text moves when its screen is next edited. `client/src/i18n/i18n.test.js` fails on a key the code uses that is missing, on an unused key, and on a plural message missing a form the locale needs. Translating later means a second catalog chosen with `DISPLAY_LOCALE`.
- **Update (Q16, 2026-12-07):** all display dates and numbers now go through `shared/locale.js` (`DISPLAY_LOCALE`, `formatNumber`, `formatDate`). Before, some numbers used the browser's locale and others `en-US`, so a German browser showed `2.633` next to `1,200` on the same page. The locale stays English to match the English copy; switching is a one-line change once translations exist. Parsing code keeps its fixed locale on purpose (commented).

### 90. Resilience and quality checks that PASSED (keep them passing)

- 15 corrupted-storage cases (invalid JSON, `null`, arrays instead of objects, wrong types, `nutrients: null`, a 3 MB value, `school=__proto__`, garbage plan/theme values) on 6 pages: **no blank screens, no uncaught exceptions, and no "NaN/undefined/null" text**.
- Three rapid clicks on "Add to food log" produced exactly **one** entry. Odd URLs (`/log?meal=<script>`, `/dining?school=__proto__`, `//evil.com`, `/login?next=https://evil.com`, `/%00`) caused no errors and **no open redirect**.
- Web Vitals locally (cached): LCP 56 to 200 ms, CLS 0.000, one 67 ms long task at 4x CPU slowdown. Structure: one `h1` per page, header/nav/main/footer landmarks, nav labelled "Main", `aria-current` set, no duplicate ids or broken label links.
- Dark theme contrast fully passes; reduced-motion emulation leaves no running animations; double-submit and scrapers' link checks (issue 73) hold.

## Round 6: found while implementing the plan (implementation agent, 2026-12-06)

### 91. Writes are refused from any origin except CLIENT_ORIGIN, including `vite preview` and deploy previews [confirmed, pre-existing]

- `requireTrustedWrite` (and before S3, the identical checks in `authRoutes` and `planningRoutes`) compares `Origin` with the single `CLIENT_ORIGIN`. Locally, `npm run preview` (port 4173) gets "This request could not be verified" when generating a plan or signing in, because the dev default is `http://localhost:5173`. Netlify deploy previews (`deploy-preview-N--site.netlify.app`) would fail the same way against the production API.
- Options (a security-policy decision for the owner): allow a comma-separated `CLIENT_ORIGIN` list (CORS and the guard), add the preview port to the development default only, or keep deploy previews read-only on purpose. The e2e tests start their own API with a matching `CLIENT_ORIGIN`.

### 92. Nutrient rows used invalid description-list markup [fixed in c7e9b79]

- Found by the new axe check: `dl > div > div > dt/dd` plus a progress bar inside each group. Now `ul > li` rows.

### 93. Campus Dining always opened on the first meal [fixed in 0774453]

- At 3 pm students saw breakfast. Today's menu now opens on the current or next meal.

### 94. R1 (show the app before the account check) must ship together with R2 [sequencing]

- While `/auth/me` is pending, `user` is `null`, so providers use the guest storage keys. Rendering pages before the check finishes would let a signed-in student see, and save into, guest data. The full-screen startup gate prevents that today. R4 was implemented without R1 (waking message, 45 s first check); R1 needs R2's data-safety work and the owner's approval.

### 95. Profile radio buttons were invisible in Safari [fixed in 6684cbd; the live site is affected until it deploys]

- Found by the WebKit e2e run (iPhone 15 emulation): the Female/Male radios measured **0 px wide**, so no circle showed. Two text-field rules (`.profile__field input` and the page-theme field rule, both older than the implementation work) also matched radios and checkboxes (width 100%, padding, border, 46 px min-height). Tapping the label text still selected the option, which is why nobody noticed.
- Fixed by scoping the field rules to text-like inputs and giving radios and checkboxes a fixed 1rem size. Firefox and WebKit now run the journeys in CI, so layout bugs like this are caught before they ship.

### 96. Testing notes for the next agent

- Playwright's request interception in WebKit swallows XHR timeouts (a real hanging server times out normally), so the "request never answers" e2e test is skipped on WebKit only.
- On this Windows machine the Bash tool expands backslash-u and backslash-n escapes inside heredocs and inline Python, which silently writes invisible characters or real newlines into source files. Use the file editor for code that needs escapes, or build characters with `String.fromCodePoint`.
- Time zones: CI runs in UTC and again with `TZ=Pacific/Auckland`. On Windows, Node honours only `TZ=UTC` (IANA names are ignored), so run `TZ=UTC npm test` before pushing anything date-related. A Q12 test passed locally (Pacific) and failed in CI for this reason; tests should pass a zone explicitly unless they are testing the default.
- Firefox (Playwright, Windows): typing into a field after an axe scan crashes the test page ("Page crashed") on any page, including untouched ones like `/profile`. Run axe at the end of a test, or in its own test.
- Git Bash rewrites arguments that start with `/` (for example `P=/dining`) into Windows paths; prefix the command with `MSYS_NO_PATHCONV=1`.
- **The test server uses the real date.** `page.clock` only moves the browser. Menu data for the real day can change what a page shows: on 2026-12-07 the "Earlier this week" test started failing in every engine because `.planner-week__earlier summary` also matched a new "Plan notes" summary inside the saved plan. Scope locators to the element itself (`:scope > summary`) rather than anything inside it.
- **CI Firefox/WebKit job runs in Playwright's image** (`mcr.microsoft.com/playwright:v<version>-noble`, pinned by digest, `--user 1001`). On 2026-12-07 `playwright install --with-deps` spent the whole 15-minute budget downloading Ubuntu packages from a slow mirror and the job was cancelled before any test ran. When Dependabot bumps `@playwright/test`, `client/src/deployConfig.test.js` fails until the image tag and digest in `ci.yml` are updated (get the digest with a `HEAD` request to `https://mcr.microsoft.com/v2/playwright/manifests/<tag>` and read `Docker-Content-Digest`).
- **The e2e API is a full local stack** (issue 99): throwaway MongoDB, AI stand-in, offline school sites, one client address per test. The first run downloads about 780 MB once (MongoDB) into `.cache/`. Killing the Playwright run also stops `mongod`. To see which school pages were served, set `E2E_LOG_SCHOOL_PAGES=1`; refused outside requests are always logged.
- **Plans must be for today or later on the server's clock.** For a full day of meals, set the browser to 7 AM _tomorrow_ (`campusInstant(addDays(campusToday(), 1), '07:00')`): the server accepts the date and no meal window has passed, whatever time the tests run.
- **WebKit on Windows reports every cookie as `SameSite=None`** in `context.cookies()`. Check cookie flags on the `Set-Cookie` response header instead.
- **Firefox reports a font download cancelled by a reload** as a console error (`downloadable font: download failed … status=2152398850`, NS_BINDING_ABORTED), about 1 run in 11. The `errors` fixture ignores exactly that message.
- **Firefox crashes during axe scans of the sign-in and sign-up forms** ("Page crashed"), even in a fresh test, so those two axe tests skip Firefox; Chrome and WebKit run them.
- **Intermittent Chrome e2e failure (2026-12-07):** twice, the first full Chrome run of the session after `npm ci` or a build had 1-2 `toBeVisible` failures; they did not come back in 600+ later Chrome runs (including rebuild-then-run) and CI passed. The test names were lost because the output was filtered. Next time run with `--reporter=list` and keep `test-results/` (a later Firefox/WebKit run deletes it) to find the test. CI retries once (`retries: 1`), which would hide a flake as "flaky" in the log; the last 8 CI runs had none.

### 97. The favicon is still the Vite starter logo [found 2026-12-07; owner decision]

- `client/public/favicon.svg` is Vite's purple lightning bolt, so the browser tab and bookmarks show another product's logo. It needs a real app icon (and a 180 px `apple-touch-icon.png` for iPhone home screens). This is a branding choice, so it is left to the owner; the share image (`og-image.png`) uses only the app name and colours.

## UI test method (so it can be repeated)

- Automated now: `npm run test:e2e` (Playwright, `e2e/`) covers page rendering, overflow and 44 px targets at 320/375/768/1280, axe WCAG A/AA, the main journeys, and failure injection (server error, offline, rate limited, HTML reply, slow and hung requests). CI also runs the journeys in Firefox and WebKit. The manual steps below are still useful for exploratory checks.

- I built the client and ran `npx vite preview --port 4173` (API offline, so the error popover in issue 20 appears on every page),
  then drove headless Chrome over the DevTools protocol with mobile emulation (320, 375 px) and desktop (768, 1280 px),
  measuring `scrollWidth` and listing elements wider than the viewport, plus screenshots. Plain `chrome --headless --window-size=375`
  is **not reliable** (Chrome enforces about a 500 px minimum width and screenshots look cut off). Pages checked:
  `/`, `/login`, `/dining`, `/log`, `/schedule`, `/profile`, `/meal-plan`. Signed-in states were not tested then (no account made); since issue 99 they are, locally, with throwaway accounts.
- Not yet read in detail: `shared/planner.js` (489 lines), `shared/planningContext.js`, `server/src/services/campusMenuSources.js` (460) and `bonAppetitParser.js`.
- Reviewed visually since (issue 99): signed-in dashboards with data, a loaded dining menu and food cards, the schedule editor, at 390 and 1440 px. Not yet: nutrition detail views opened.

## Feature and UX recommendations (ideas only, nothing implemented)

Based on the README feature list, the pages I rendered, and the code. Grouped by theme, with a rough priority:
**P1** = biggest value or removes a real pain point, **P2** = solid improvement, **P3** = nice to have. "Where" points at the
likely files. Every item should come with tests where logic is involved (the repo already has good unit-test habits).

### 98. Meal Plan's "Official dining menu" link had no address [fixed 2026-12-07]

- Found while splitting `NutritionPlanner.jsx`: the day view linked to `DINING_SCHOOLS[0].sourceUrl`, but schools keep their URL under `cafe.sourceUrl`, so `href` was `undefined` for every school. The "Official dining menu ↗" text could not be clicked or reached with the keyboard. It would also have pointed at the first school for everyone.
- Fixed: `planSourceUrl(plan)` in `data/plannerView.js` uses the plan's own menu `sourceUrl`, then its cafe's, and the link is hidden when neither exists. Unit test plus an e2e check that a Pacific plan links to the Pacific site. The live site has this bug until `dev` reaches `web-server`.

### 99. End-to-end tests needed paid or outside services; accounts and AI plans were untested [fixed 2026-12-07]

- **Before:** the e2e API started without a database and without an AI key, so nothing about accounts (sign-up, sign-in, sessions, per-account data, rate limits) or AI-assisted plans was tested in a browser. Its planner also fetched Pacific's real menu site on every run, and three planning tests pinned the browser to December 2026 while the test server plans with the real clock, so they would have failed once those dates passed.
- **Now, for free and offline** (`e2e/support/`, started by `playwright.config.js`):
  - `api-server.mjs` starts a throwaway MongoDB (`mongodb-memory-server-core`, MIT, dev only; the 74 MB binary is downloaded once into `.cache/mongodb-binaries`, git-ignored, and cached in CI). It is deleted when the run ends.
  - An **AI stand-in**: a local HTTP server that answers `POST /v1/messages` in the Anthropic Messages format, checks the key and `anthropic-version` headers, and picks the last option of each meal with a recognisable reason. The server reaches it through `AI_BASE_URL`, which `server/src/config/env.js` **ignores in production** (a server test checks this), so a stray env var cannot redirect real student data. No real Anthropic call is made.
  - `schoolSites.mjs` answers Pacific's menu pages from the synthetic test menu, in the shape of the real Bon Appétit page, and refuses every other outside address with a 503 and a warning in the log.
  - Each test gets its own made-up client address (`X-Forwarded-For`, trusted for one proxy hop only in the test server), so the real rate limits stay on and are counted per test, as production counts per student.
  - Dates in the planning tests are relative to the real day (`campusToday`, `addDays`, `campusInstant`, `mondayOnOrAfter` in `support/testMenu.mjs`).
- **New tests:** `e2e/accounts.spec.js` (10: sign-up/sign-in/sign-out, cookie flags read from the `Set-Cookie` header, the session is invisible to page scripts, guest vs account data separation, sign-up errors, the same answer for a wrong password and an unknown email, the per-account lock after 10 failures, a session ended elsewhere, keyboard-only sign-in, `?next=` to another site ignored, axe on both forms with errors shown, and a signed-in AI plan with the stand-in's reasons). `e2e/features.spec.js` (8: Schedule add/validate/overlap/edit/delete/reload, Dining "Log" to Log Food to the Dashboard, moving a log entry to yesterday, Profile and Dashboard showing the same calorie target, Meal Plan review-and-log, swap and keep, every navigation link with `aria-current`, the colour theme across pages and reloads). Both run in Chrome at 1280×720 and in Firefox, and WebKit at iPhone size (390×664). Chrome 95, Firefox and WebKit 136 pass (3 skips, below).
- **Bugs found by these tests, fixed here:**
  - **Meal Plan request loop.** When a returned plan did not match the request's context key (for example a newer server computes the key differently, which happens briefly after every deploy that changes planning), automatic planning asked again at once, over and over, until the rate limit stopped it: 11 requests in 4 seconds in the test. Signed-in students would have spent AI calls the same way. `useMealPlan` now keeps the attempt recorded when the plan does not match, so it asks once; the buttons and changed inputs still plan again. Regression e2e test in `journeys.spec.js`.
  - **Sign-in error focus race.** After a failed sign-in, focus was meant to move to the error message, but a `requestAnimationFrame` after the `await` could run before React showed it, so focus stayed on the page in 2 of 3 runs and screen reader users heard nothing. Focus now moves in an effect after the message renders, once per failure.
- **Found, not changed (for later):**
  - Schedule "Delete" removed an event from every day at once, with no confirmation or Undo. **Fixed (2026-12-07, phase 15):** the delete message is a toast with Undo, which puts the event back in its place and saves it.
  - The Dashboard's "Daily nutrition" rows showed up to 4 decimals for macros ("0.9324 / 48 g" protein, while the card above said 0.93). **Fixed (phase 15):** 2 decimals, or 3 significant digits under 0.1 so "0.0024 mg" keeps its meaning.
  - Meal Plan "Save eaten foods" had no Undo. **Fixed (phase 15):** a toast with Undo that removes exactly the foods that save added.
  - Reviewed screenshots at 390×844 and 1440×900, signed in with data: Dashboard, Meal Plan (Claude-assisted badge, stand-in reasons, past-window meal greyed), Dining, Schedule, Log Food with the toast above the phone bar, sign-up and the not-found page. No overlap, clipping or overflow found.

### 100. What R1 and R2 would change, measured before building them [research 2026-12-07; owner decision]

The owner asked to hold R1 (show the app while the account check runs) and R2 (keep the last-known user while the check is unresolved) and to find out how they would turn out. Nothing here is implemented.

**Today.** The app shows "Opening your planner…" until `GET /api/auth/me` answers. It waits up to 45 s (`COLD_START_TIMEOUT_MS`), and after 4 s it adds "Waking up the server…". The free Render instance sleeps after about 15 minutes without traffic and takes up to about a minute to wake (22 s on 2026-12-07; the static site itself loaded in 0.6 s). Every first visit after a quiet spell waits on that screen, guests included, although a guest needs no account at all.

**What R1 would unlock, measured.** A throwaway probe answered the account check at once (as R1 would for a guest) and held every other API call for 25 s, like a cold start, then looked at each page after 3 s at phone size:

| Page                                                  | Usable at once?                              | Waits on              |
| ----------------------------------------------------- | -------------------------------------------- | --------------------- |
| Dashboard, Schedule, Profile                          | Yes, fully (local data)                      | only the status dot   |
| Log Food: recent foods, manual entry, editing the log | Yes                                          | -                     |
| Log Food: common-food search                          | No                                           | `/api/common-foods`   |
| Campus Dining                                         | No (17 skeleton cards)                       | `/api/dining/pacific` |
| Meal Plan                                             | No ("Updating this day…", 14 skeleton cards) | `/api/plans/generate` |

So R1 makes half the app instant. The other half (menus, plans and food search) needs the same sleeping server either way.

**A problem R1 would create: timeouts.** Today the 45 s account check wakes the server before any other call is made. Without the gate, the other calls reach the sleeping server themselves, and they give up sooner: plans after 12 s, menus after 20 s, food search after 10 s (axios default). None of them retries on its own. On a cold start, R1 alone would swap one calm waiting screen for error messages on Meal Plan, Dining and the search. R1 therefore also needs those calls to wait for a waking server: a longer first-call timeout or automatic retries with backoff while `/api/status` is not answering yet.

**Why R1 needs R2 for anyone who has signed in (issue 94).** While the check runs, `user` is `null`, so the food log, profile, schedule and plans are read from and written to the guest keys. A signed-in student would see the guest data (usually empty, so "my log is gone"), and anything logged in those seconds would be saved as a guest and disappear from view when the check finishes. R2's fix is to remember who last signed in on this device and use that account's keys until the check answers.

**R2's remaining risks.**

- **Session expired or revoked** (7-day lifetime, "signed out elsewhere"): the remembered account's data would show until the check says "signed out", which on a cold start is up to 45 s. On a shared computer, the next person could see it for that long. Signing out normally would forget the user, so this only affects sessions that ended without signing out on this device. The data is in this browser's storage either way; R2 would put it on screen.
- **Writes before the check answers:** the safe choice is to block saving with a banner ("Checking your account…") until the check confirms the user. That keeps data in the right place, but on a cold start a returning student could look at their day but not log food for up to a minute, the very thing they came to do.
- **Upgrade day:** devices signed in before R2 ships have no remembered user, so their first visit would still need the old gate (or the guest/account mix above). Checking for existing account-scoped keys (`*.user.<id>`) would identify them without a new key.
- R2 adds a new localStorage key (or a non-secret `cnp_signed_in` cookie). Per the project rules, adding a storage key needs the owner's approval.

**Options, cheapest and safest first.**

1. **Keep the server awake (no code).** A free uptime monitor pinging `GET /api/status` every 10-14 minutes, or a paid always-on Render instance (decision 1). This removes the cold start for everyone and every page, including menus and plans, which R1 cannot fix. It is already on the owner list (Q14). One always-awake free instance uses about 744 of Render's 750 free hours a month, so it only fits if it is the workspace's only free service. Owner decision: an outside service, and Render's free tier is meant to sleep.
2. **R1 for guests only (low risk).** Skip the gate when this browser has never had a signed-in account (no `*.user.*` keys). There is no account data to mix up, so R2 is not needed. It still needs the cold-start timeouts and retries above. Most first-time visitors are guests, so they would get the app at once.
3. **Full R1 + R2.** Everyone gets the local pages at once. Remembered accounts are read-only until confirmed, with the shared-computer window above. This is the largest change and needs careful tests: a failed first check then success, expiry during the wait, two tabs, and signing in as someone else.

**Recommendation:** option 1 first, since it is free or cheap and fixes the whole wait. Then option 2 if guests still wait. Leave option 3 unless the owner wants signed-in students to see their day during a cold start and accepts read-only logging and the shared-computer window.

### A. Foundation (do these first, other features depend on them)

- **P1 Cloud-sync profile, schedule, food log, saved plans.** Today all of it lives in browser `localStorage`
  (`cnp.profile`, `cnp.schedule.v1`, `cnp.foodLog.v1`, saved plans), so signing in on a phone shows an empty app and
  clearing browser data deletes a student's history. The README already lists this as "the next step". Where: new Mongoose
  models + `/api/profile|schedule|logs` routes behind the existing cookie auth; client data modules in `client/src/data/`
  (`foodLog.js`, `schedule.js`, `profile.js`) get a sync layer with offline-first writes. Include a one-time "import my
  guest data into this account" prompt (guest data is currently kept separately) and last-write-wins or per-entry merge.
- **P1 Make the first-run experience guided.** A new visitor lands on an all-zero dashboard with an error popover (issue 20).
  Add a 3-step onboarding checklist card: 1 pick school, 2 set profile (goal), 3 log first meal; show progress, hide when done.
  Where: `Dashboard.jsx` (reuse the "Your personal metrics" setup prompt).
- **P1 Friendlier loading/cold-start states** (ties to issue 6). Show a skeleton and "Waking up the server, this can take
  up to a minute" with an automatic retry instead of an error. Where: `AuthProvider.jsx`, `api.js` (retry with backoff), dining/plan hooks.
- **P2 Installable PWA + offline.** There is no web manifest or service worker (`client/public` only has `_redirects` and
  `favicon.svg`). Add `manifest.webmanifest`, icons, and a service worker caching the shell and last-viewed menu/plan, so it
  can be added to a phone home screen and opens in a dining hall with weak Wi-Fi.

### B. Logging food faster (the daily-use loop)

- **P1 One-tap "Add" buttons everywhere food appears.** Dining cards, plan meals, and recent foods should have a visible
  **+ Add to Breakfast/Lunch/Dinner/Snack** split button that logs the default serving immediately with an **Undo** toast
  (undo already exists for removals), instead of navigating to a review page each time. Keep the review page as "Adjust".
  Where: `DiningFoodCard.jsx`, `MealCard.jsx`, `LogFood.jsx`, `FoodLogProvider.jsx`.
- **P1 "Log this meal as planned" button** on each planned meal in Meal Plan (adds all its foods in one tap), plus
  "Mark as skipped". Today users must review portions food by food.
- **P2 Quick servings stepper** (-/+ buttons and presets 1/2, 1, 1 1/2, 2) in place of typing numbers; large tap targets on mobile.
- **P2 Copy yesterday / copy a meal** ("Repeat breakfast from yesterday"), and **saved meals/favorites** ("My usual oatmeal")
  as a one-tap bundle. Recent foods (max 6) could grow to a searchable history with a star toggle.
- **P2 Barcode scan / photo-assisted logging** for packaged foods (Open Food Facts API is free; camera via `BarcodeDetector` or a
  small library). Dining-hall food is covered by menus, but snacks from the store are not.
- **P3 Water and supplement tracking** buttons (+250 ml), shown on the dashboard.
- **P3 Search quality:** debounce, highlight matches, recent searches, voice input; show "no results, add it manually" as a button.

### C. Dashboard clarity

- **P1 Make the cards actionable.** Each macro card (Calories/Protein/Carbs/Fat) should be a button leading to a detail view
  with "what to eat next to hit this" suggestions from today's open meals. Show "left today" (remaining) rather than only
  "0% of target", with a clear ring/bar and color states (under, on track, over).
- **P1 Date navigation:** previous/next day arrows and a date picker on Dashboard and Log Food (log date exists only on the log
  form). Let users review and edit any past day from the dashboard, plus a "Today" jump button.
- **P2 Weekly and monthly trends:** simple charts (calories vs. goal, protein streak, weight over time). Needs the cloud sync
  above; use a small chart lib or hand-rolled SVG. Add an optional weight check-in on the profile with a trend line.
- **P2 Streaks and gentle goals** ("logged 5 days in a row"), reminders to log (Web Push/email, opt-in).
- **P2 Micronutrient view that explains itself:** which foods to add for low nutrients ("low on iron: spinach, beans in the
  Marketplace today"), tying nutrient gaps to the campus menu. Where: `MicronutrientSection.jsx` + dining data.
- **P3 Daily summary "wrap-up" card** at night: what went well, one suggestion for tomorrow.

### D. Campus dining discovery

- **P1 More schools and an easy way to request one.** Only 5 schools (`server/src/data/diningSchools.js`). Add a "Request my
  school" button that stores the request (small `/api/requests` endpoint) so demand guides which parser to write next.
  Longer term: a generic parser interface and tests per school (see issues 7 and 18 for scraper health).
- **P1 Filters as visible chips, not hidden selects:** meal period tabs (Breakfast/Lunch/Dinner/Late night), diet chips
  (Vegan, Vegetarian, Gluten-free, Halal, Nut-free), allergen exclusions from the profile applied by default with a clear
  "hiding 12 foods that conflict with your profile" toggle. Where: `CampusDining.jsx`, `useDiningMenu.js`, profile restrictions.
- **P1 "Open now / closes in 40 min" badges** on dining halls using the published service windows the planner already reads.
- **P2 Sort and highlight:** sort by protein, calories, or "best for my remaining macros"; show a macro fit score per item.
- **P2 Favorite stations/foods** and "your favorite is on the menu today" alerts; compare two dishes side by side.
- **P2 Menu freshness:** show "updated 3 min ago" and a Refresh button; clearly label stale menus (the API already returns `stale`).
- **P3 Crowd/wait-time hints and ratings**, only if there is a data source or user-submitted input (needs moderation).

### E. Meal planning

- **P1 Make every plan control a visible button:** per-meal **Swap**, **Lock/Keep**, **Remove**, **Add food**, and a day-level
  **Regenerate** with a "why this meal" line (protein goal, free time, dining hall hours). Keep/swap exist but are partly hidden
  in the review flow (`NutritionPlanner.jsx`, `WeeklyMealPlan.jsx`).
- **P1 Explain empty states with a fix button.** The page currently says "Complete your nutrition profile and check your
  schedule" as plain links. Use primary buttons ("Set up profile", "Add class schedule") that deep-link to the right form.
- **P2 Plan constraints UI:** budget of meal swipes/dining dollars, max prep/wait time, cuisine preferences, "no repeats this week".
- **P2 Shopping/grocery list** for off-campus meals or dorm cooking, and a "meal prep" mode with scaled recipes.
- **P2 Share/export:** print or share the week as an image/PDF, add meals to the calendar (.ics export of the schedule + plan).
- **P3 AI chat helper** ("what's a high-protein lunch near my 12:30 class?"), reusing the Claude planner with strict limits
  (see issues 11 and 12 for auth header and cost caps first).

### F. Schedule

- **P1 Visual week grid** (time-of-day columns with event blocks, drag to create/resize) alongside the list agenda; tap an empty
  slot to add an event. On mobile, a day-swipe view.
- **P2 Import** a class schedule from an `.ics` file or pasted text; duplicate event / copy to other weekdays; color by type.
- **P2 One-off dates and exceptions** (not only recurring weekdays), term start/end dates, and "no class this Friday".
- **P3 Travel time between locations** feeding the planner's free-window logic.

### G. Profile and goals

- **P1 Show how targets are computed with an "Edit target" override** (custom calories/macros button, reset to recommended),
  and a plain-language goal picker (Lose / Maintain / Gain with a rate slider) with a safety floor and disclaimer.
- **P2 Allergies as first-class data** (separate from preferences), shown as warning chips on dining items and plans.
- **P2 Units toggle (metric/imperial) saved globally;** form shows both live conversions; inline validation messages next to fields.
- **P3 Health disclaimer and links** (not medical advice) and an option to export or delete all personal data.

### H. Accounts and trust

- **P1 Password reset and email verification** (currently none; a forgotten password locks the account). Needs an email provider.
- **P2 Account settings page:** change email/password, sign out of all devices, delete account and data, download my data (JSON/CSV).
- **P2 Sliding or "remember me" sessions** (see issue 9) and a clear "your session expired, sign in again" message instead of silent logout.
- **P3 Social/sign-in options** (Google/Apple "Sign in with") for students, and optional school-email verification.

### I. Interaction and visual polish (intuitiveness)

- **P1 Use real buttons for primary actions.** Several actions are text links ("Complete profile ->", "Log food ->", "Your
  targets ->") or hidden until hover. Give each main action a visible filled/outlined button with an icon and at least 44x44 px
  hit area (the desktop nav icons have no visible labels until hover; add always-visible labels or an expandable sidebar).
- **P1 Toasts and inline feedback** for save, undo, errors (replace blocking inline messages), with `aria-live` for screen readers.
  **Done for Log Food (U9, 2026-12-07), Schedule delete and Meal Plan logging (phase 15):** `components/ToastProvider.jsx` + `hooks/useToast.js`. Errors stay inline next to their fields on purpose (a toast would hide which field is wrong). Other screens can call `showToast({ message, actionLabel, onAction })`; good next candidates are "Log this meal" on the Meal Plan (it has no Undo yet) and Profile/Schedule saves.
- **P2 Empty states with a clear next step button** on every list (no foods logged, no events, no recent foods).
- **P2 Keyboard shortcuts and a command palette** ("/" focuses search, "n" new food) for power users; the header search pill
  could become a real inline search box with suggestions instead of just a link to Dining.
- **P2 Accessibility pass:** focus rings on all controls, color contrast check of muted text on dark theme, `prefers-reduced-motion`
  already handled in CSS, test with a screen reader, make charts readable via text alternatives.
- **P2 Fix mobile squish items 19 to 23** as part of this, and add Playwright screenshot tests at 320/375/768/1280 px so layout
  regressions are caught (the CDP script described under "UI test method" is a starting point).
- **P3 Celebrations and microcopy:** small confetti/checkmark when a daily goal is met; friendlier, consistent empty/error text.
- **P3 Localization-ready strings** and a first pass at Spanish if the audience warrants it.

### J. Engineering and operations that unlock features

- **P1 Fix CI first** (issues 1, 2), add `test:auth|planner|dining|schedule` to the workflow, and add a smoke test for the built client.
- **P2 Error and uptime monitoring** (Sentry or similar, Render health checks, a keep-alive ping) and structured server logs (issue 18).
- **P2 API versioning and input validation** (e.g. Zod) for the new sync endpoints; per-route rate limits (issue 13).
- **P3 Analytics (privacy-friendly)** to learn which pages and buttons students actually use before building the larger items.

### Suggested build order

1. Fix CI, formatting, header/trust-proxy issues (issues 1, 2, 4, 11). 2. Mobile layout fixes (19 to 23) + real buttons and toasts (I).
2. Cloud sync + onboarding + cold-start states (A). 4. One-tap logging and plan buttons (B, E). 5. Dining filters and open-now (D).
3. Trends, schedule grid, password reset and account settings (C, F, H). 7. PWA, barcode, sharing, AI chat (rest).

## Things that look fine

- Deployed client matches HEAD; `/`, `/login`, `/dining` return 200 (SPA fallback works); `/api/*` proxy works.
- `/api/health`: MongoDB `connected`. `/api/status` ok. `/api/dining/schools` ok.
- HSTS header present on the Netlify site. Passwords use salted scrypt; session cookie is HttpOnly, SameSite=Lax,
  Secure in production; CSRF header + Origin check present; auth tests cover many abuse cases.
- No secrets committed (`server/.env.example` has placeholders only; `.env` is gitignored).

## Suggested next steps for the following agent (in order)

1. Run `npx prettier --write server/src/services/campusMenuSources.js`, push, and confirm CI goes green (fixes issue 1).
2. Add the other four test scripts to `.github/workflows/ci.yml` (issue 2).
3. Check Render logs for the `X-Forwarded-For` warning; if present, set `trust proxy` (issue 4). Confirm `CLIENT_ORIGIN` on Render (issue 5).
4. Decide on the Node pin (install Node 24 with fnm, or loosen it) (issue 3).
5. Investigate the Claude auth header (issue 11) and add logging to the dining catch (issue 18). Investigate UC Davis empty menu (issue 7) and the cold-start handling in `AuthProvider` / `api.js` (issue 6).
6. Reminder: needs `server/.env` (copy from `server/.env.example`, fill `MONGO_URI`) before `npm run dev` works with accounts.

## H11: agent usability walkthrough (2026-12-08)

**This is not a usability test.** The agent walked the first-visit tasks at
360 x 740 (a common Android size) as a new guest. It reviewed screenshots of
Dashboard, Log Food, Campus Dining (before and after picking a school), Meal
Plan, Schedule, Trends, Profile, Sign up and Help. An agent knows the app's
structure and can't show where real students get confused, hesitate or give up.
The plan item (5 students, think-aloud, on their own phones) is still open.

What worked:

- **Get started card:** first on the Dashboard, so the first action is clear.
- **Bottom navigation:** short labels; the active tab is obvious.
- **Campus Dining:**
  - a school list with the dining hall under each name;
  - after picking a school, meal period chips and macros per item are easy to scan.
- **Empty states** are encouraging and say what to do (Log Food "Your day starts
  here", Meal Plan).

Findings, most important first (none fixed yet):

1. **Fixed (2026-12-08):** **Meal Plan, first visit:**
   - "Refresh this day" and "Print / Save as PDF" are greyed out, and the reason
     ("Complete your nutrition profile and check your schedule") sits below them,
     under the AI switch and the meal timing panel. On a phone the reason is
     below the fold.
   - Suggestion: put the reason directly under the disabled buttons, or replace
     them with a "Set up your profile" button until the profile is complete.
2. **Fixed (2026-12-08):** **Calorie numbers:** Log Food quick picks show values like `316.54 kcal`,
   `536.8 kcal` and `122.22 kcal`. Two decimals suggest a precision the
   estimates don't have, and make the list harder to scan. Suggestion: whole
   calories in lists; keep decimals only for small amounts in grams.
3. **Fixed (2026-12-08):** **Get started, height and weight:** the boxes show `175` and `70` as
   placeholders. In the screenshot they read like values that are already filled
   in. A student might think they don't need to enter anything, or might save
   without noticing they weren't counted. Suggestion: use an empty box with a
   hint ("e.g. 175") or a lighter placeholder colour.
4. **Dashboard length:** for a new guest it is about 5 phone screens, and most of
   it is zeros (four macro cards, Daily nutrition, four micronutrient groups).
   Suggestion: until something is logged, fold "Daily nutrition" and
   "Micronutrients" behind one "See your targets" link.
5. **Fixed (2026-12-08, #51):** **Campus Dining: focus is lost after picking a school.**
   - The pressed school card is removed when the menu appears, so keyboard focus
     dropped to the page. Focus now moves to the dining hall heading.
   - **Correction:** the "Skip to content" link seen over the page in the
     screenshots is a Playwright artifact when it stitches tall screenshots. A
     probe showed the link stays off-screen (top -84 px) and unfocused. Ignore it
     in full-page and element screenshots.
6. **Log Food, meal choice:** "Log to meal" defaults by the time of day, which is
   good, but sits above the navigation bar and is easy to miss. A student might
   log breakfast as lunch. Suggestion: repeat the meal in the add button
   ("Add to lunch").

Next: run the real five-student round (H11) and check whether 1 to 3 show up
there before changing them, except 2 and 5, which are safe to fix any time.

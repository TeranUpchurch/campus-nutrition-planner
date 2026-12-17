# Design Decisions

> Historical: the scaffolding decisions from the class-project days (2026). The current
> rules are in `CLAUDE.md` and the owner decisions in `AGENT_PLAN.md`.

A running log of the choices made while scaffolding this project, and why.
Add an entry whenever the team makes a decision someone might later question.

## Public campus dining lookup

The backend fetches the configured Bon Appétit cafe/date page and parses its embedded JSON with Cheerio for supporting HTML such as hours and date links. It never executes upstream scripts or inserts upstream HTML into the React page. The Marketplace is Pacific's initial integrated cafe; other listed cafes link to their official pages.

Provider requests use a fixed school registry, real/date-range validation, a 10-second timeout, and a four-megabyte response limit. Each date is cached for five minutes with shared concurrent fetches. Stale results are explicitly marked and never substituted for another date. Missing nutrition/ingredients stay missing, including items labeled Information Unavailable.

The HTTP server starts independently of MongoDB so public dining remains usable when database setup is missing or the database is unavailable. `/api/health` still reports database state accurately. Future database-backed endpoints must check readiness and report unavailable database operations clearly. The selected school is saved separately in browser storage until account-backed profiles exist.

## 1. Single repository with two npm workspaces

**Decision:** one Git repo at the root, with `client/` and `server/` declared as
npm workspaces.

**Why:** one `npm install`, one `npm run dev`, one authoritative
`package-lock.json` and therefore far fewer merge conflicts; features that span
both apps land in a single commit/PR. For a two-person class project this keeps
the feedback loop as short as possible.

**Consequence:** dependencies are hoisted into the root `node_modules`. Always
run `npm install` from the root. Nested `package-lock.json` files are git-ignored.

## 2. The API is split into `app.js` and `server.js`

**Decision:** `server/src/app.js` builds and exports the Express app;
`server/src/server.js` loads config, connects to MongoDB, and calls `listen()`.

**Why:** tests (and future tooling) can import the app and make requests against
it without opening a port or a database connection. This is the single biggest
enabler of painless backend testing later.

## 3. Layered backend folders (routes → controllers → models)

**Decision:** `routes/` stays thin and delegates to `controllers/`; data access
goes through Mongoose models in `models/`.

**Why:** it gives every new teammate an obvious place to put code, which prevents
the "one giant `server.js`" outcome that most from-scratch MERN projects hit.

## 4. Centralised error handling

**Decision:** handlers throw `ApiError(status, message)`; a single
`middleware/errorHandler.js` converts errors into JSON responses and maps
Mongoose errors (`ValidationError` → 400, `CastError` → 400, duplicate key
`11000` → 409). Unknown routes hit `middleware/notFound.js`.

**Important Express 5 detail:** `app.get('*')` throws in Express 5 because it
now uses `path-to-regexp` v8. Use `app.use(notFound)` (as we do), or the named
wildcard `/*splat`.

Express 5 also forwards rejected promises from `async` handlers to the error
middleware automatically, so no `asyncHandler` wrapper is needed.

## 5. No CORS wildcard

**Decision:** `cors({ origin: env.CLIENT_ORIGIN })` instead of bare `cors()`.

**Why:** the permissive default (`*`) is a habit that becomes a vulnerability the
moment the app has auth. In development the Vite proxy means CORS isn't even
exercised for client calls; the setting matters for direct and deployed access.

## 6. Single axios instance in `client/src/services/api.js`

**Decision:** all HTTP requests go through one configured axios instance with
`baseURL: '/api'` and shared interceptors.

**Why:** auth headers, error normalisation, and base URLs get handled in exactly
one place, so components never build URLs or parse axios errors themselves.
Components and hooks should import from `services/`, never `axios` directly.

## 7. Relative `/api` URLs + Vite dev proxy

**Decision:** the client requests `/api/...`; Vite proxies that to
`http://localhost:5000` in development. The Netlify rewrite in
`client/public/_redirects` proxies the same path to Render in production.

**Why:** requests stay on the site's origin in the browser, so the same
session cookie works for sign-in and subsequent session checks. The client
uses the same API paths in both environments.

## 8. `dotenv` rather than Node's `--env-file`

**Decision:** keep `require('dotenv').config()` in `server/src/config/env.js`.

**Why:** it works identically across every Node version and every start command
(`node`, `nodemon`, workspace scripts) without threading extra CLI flags through
`package.json`.

## 9. Removed the direct `mongodb` dependency

**Decision:** `server/package.json` depends on `mongoose` only, not `mongodb`.

**Why:** Mongoose 9 bundles its own compatible MongoDB driver. Declaring both
directly risks version drift between the two and gives two ways to do the same
job. Add `mongodb` back only if we need the raw driver API for something Mongoose
can't express.

## 10. Secrets never enter the repository

**Decision:** `.env` is git-ignored; each teammate maintains their own, seeded
from a committed `.env.example`.

**Why:** the Atlas connection string contains a live credential. Once committed,
it lives in Git history forever, and rotating it is the only remedy.

**Note:** `server/.env` contained a real Atlas password while being scaffolded in
plaintext, and no `.gitignore` existed at the time. That credential must be
rotated (Atlas → Database Access → Edit Password) and the new value placed only
in the local, git-ignored `.env`. Verify protection at any time with:

```bash
git check-ignore -v server/.env client/node_modules
```

## 11. `main` is protected by convention, not by GitHub

**Decision:** keep the repository private on the free plan, and treat the working
agreement in the README as the enforcement mechanism, with CI as the safety net.

**Why:** GitHub's branch protection rules _and_ repository rulesets are only
available for private repositories on a paid plan. Both endpoints answer with
`403 Upgrade to GitHub Pro or make this repository public`:

```bash
gh api repos/<owner>/<repo>/branches/main/protection   # 403
gh api repos/<owner>/<repo>/rulesets                   # 403
```

**Consequences:**

- A teammate _can_ push straight to `main`. Nothing but the agreement stops it.
- CI runs `npm run lint`, `npm run format:check` and `npm run build` on every push
  to `main` and every pull request, so a broken `main` is visible in ~20 seconds.
- If real enforcement is ever needed, the free route is to make the repository
  public; both protection rules and rulesets unlock immediately.
- Keep the history clean instead: branch per task, open a PR, have the other
  person review and merge. GitHub's PR view (Files changed → Review) gives us the
  review step for free even without enforcement.

## 12. Browser support

**Decision:** support the browsers Vite 8 builds for by default ("Baseline widely
available"): Chrome and Edge 111+, Firefox 114+, Safari and iOS Safari 16.4+.
No polyfills are shipped.

**Why:** these cover the phones and laptops students actually use, including
iPhones a few years old, without the bundle cost of polyfills.

**How it is kept true:**

- CI runs the user journeys in Chrome, Firefox and WebKit (an iPhone-sized
  screen). Run them locally with
  `E2E_ALL_BROWSERS=1 npm run test:e2e -- --project firefox --project webkit`.
- APIs that exist only on HTTPS pages get a fallback: new ids come from
  `client/src/utils/id.js`, not `crypto.randomUUID` directly.
- Dynamic viewport units (`dvh`, `svh`) come after a `vh` line, so older
  browsers still get a sensible height.

## Dining plan generation

Use the Anthropic Messages API with a configurable Claude Sonnet 5.5 model
behind a server-only adapter. Generate vetted food combinations in shared
code, then let Claude select only published option IDs and explain choices.
Shared pure modules retain the existing dashboard target and serving formulas;
client data modules re-export them for compatibility. Provider responses
cannot supply authoritative nutrition, foods, hours, or quantities.

Retain a deterministic fallback when AI is not configured or cannot complete.
Source labels and ingredients govern strict restriction eligibility. Food-role
hints improve meal composition but cannot establish allergen or certification
claims. Missing nutrition stays unknown even when an eligible meal is suggested.

Keep plans in the current browser/account storage model until coordinated cloud
sync exists. Review and log eaten portions in one write using stable plan entry
IDs. Paid AI calls use current account sessions; guests retain the menu-based
planner. Credentials and provider errors remain on the server. See PLANNER.md
for setup, deadlines, request limits, and remaining limitations.

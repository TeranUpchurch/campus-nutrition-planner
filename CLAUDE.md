# Campus Nutrition Planner: start here

## What this is for

A student opens it on a phone, sees what their dining hall serves today that fits their
goals, and logs a meal in a tap. Since 2026-12-13 it is the owner's long-term personal
project, not a class project: it should impress recruiters and interviewers, and grow
toward real users. Keep accounts, sync and MongoDB. Keep features that are good; remove
only what is genuinely useless. It must stay free to run, easy to maintain, and smooth.
The version before the 2026-12-13 audit is kept as `archive/before-audit-2026-12-13`.

`AGENT_PLAN.md` (owner decisions, open tasks, releases) and `AGENT_NOTES.md` (numbered
issues, research) are long: search them (`grep -n "issue 56" AGENT_NOTES.md`).

## Layout

- `client/`: Vite + React app. `server/`: Express + MongoDB API (CommonJS).
  `shared/`: ES modules used by both (targets, food log, planner, profile), imported as
  `@shared/...` in the client, or by relative path in modules that `node --test` runs.
- Dining sources: `server/src/services/` (`openMenuSources.js`, `campusMenuSources.js`,
  `bonAppetitParser.js`), schools in `shared/diningSchools.js`, hosts checked in `docs/DATA_SOURCES.md`.
  Before adding a school, check its menu host's robots.txt and terms (one read-only request
  each) and record them there; skip a school whose terms forbid automated reading.
- Nutrition targets: `shared/requirements.js` (`personalizedGoals` feeds Today, Trends and
  Meal Plan); profile fields and validation: `shared/profile.js`. Help page copy must match.
- App text is written in place, in English. Page titles: `PAGE_INFO` in `client/src/utils/navigation.js`.

## Rules

- Work on `agent/*` branches cut from the latest `main`; reach `main` by pull request.
  Do not stack a branch on another open PR unless it truly depends on it. Never commit
  to `main`. `dev` is kept but unused.
- The live site (Netlify) and API (Render) deploy from `main`, so every merged PR is a
  release: tag the merge `v<yyyy.mm.dd>` (`.2`, `.3` for more that day). Each PR gets a
  Netlify deploy preview; accounts and AI fail there (issue 91: the API accepts
  writes only from the live site's origin), everything else works.
- Push, merge, or change Netlify/Render settings only when the owner says so.
- Never rename storage keys or data formats; add optional fields with defaults and make
  readers accept old data (users keep their data in their browsers).
- Logic changes: write the failing test first. Keep each PR revertible on its own.
- Prettier only on files you changed. `AGENT_PLAN.md` and `AGENT_NOTES.md` are
  excluded: keep their tables unpadded (`| a | b |`).
- Live site: single read-only GETs only; no accounts on production. Never fetch school
  sites in tests.
- Ask before: paid services or secrets, account migrations, enforcing CSP, deleting branches.
- Health or safety wording: list every new or changed sentence in the PR for owner approval.
- Comments say why, in words. Do not cite plan task IDs; issue numbers are fine.
- PR body: What changed / Why / How verified / Risk and rollback, ending with the
  Claude Code attribution line. The PR is the record of a task: no progress log.
- Never launch, open, or focus, Cursor, Grok Build, or any external IDE/Editor. Do not run cursor, code, or start commands, and run all tests/browsers headless in the background.
- Git and gh open Cursor as their editor on this machine: give every commit, merge, tag
  and PR its message on the command line (`-m`, `--no-edit`, `--body`).

## Commands

- `npm test` (unit + API, ~60 s), `npm run lint`, `npm run format:check`.
- `npx playwright test <file> -g "<name>"`: run only the browser tests you touched.
- `npx playwright test --workers=6`: whole Chrome suite (~4 min). Run it once before
  opening a PR, not after every edit.
- Firefox and WebKit run in CI only (WebKit is not installed locally).
- On this Windows 10 machine the test database's default MongoDB (8.3) does not start:
  prefix local Playwright runs with `MONGOMS_VERSION=8.2.6` (CI on Linux needs nothing).
- Local API: `PORT=5000 node server/src/server.js`; client: `cd client && npx vite`.
  Stop only the processes you started (Vite leaves a child node process on Windows:
  check the port afterwards).

## CI (.github/workflows)

- `ci.yml` runs on every pull request (not on pushes): lint and format always; for
  anything beyond docs, also unit tests in two time zones, the dependency audit, Chrome
  e2e (builds the client), and Firefox and WebKit journeys as two parallel jobs. Its
  "CI result" job is the check `main` requires. `secrets.yml` always runs.
- An UptimeRobot monitor (owner's free account) pings `/api/status` every 5 minutes, so
  Render's free instance never sleeps and the owner is emailed if the API goes down.
- Page checks enforce 44 px tap targets at 320 px. Fonts render taller on Windows,
  so a target can pass locally and fail in CI: give small controls 44 px of height.

## Keeping the docs short

- Remove finished rows from AGENT_PLAN.md section 4.
- A fixed issue keeps its one-line row in the AGENT_NOTES.md status index; delete its long write-up.

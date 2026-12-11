# Campus Nutrition Planner: start here

Short on purpose. `AGENT_PLAN.md` (rules, owner decisions, open tasks, releases) and `AGENT_NOTES.md`
(numbered issues, research) are long: search them for what a task needs
(`grep -n "issue 56" AGENT_NOTES.md`) instead of reading them whole.

## Layout

- `client/`: Vite + React app. `server/`: Express + MongoDB API (CommonJS).
  `shared/`: ES modules used by both (targets, food log, planner, profile).
- Dining sources: `server/src/services/` (`openMenuSources.js`, `campusMenuSources.js`,
  `bonAppetitParser.js`), schools in `shared/diningSchools.js`, hosts checked in `docs/DATA_SOURCES.md`.
- Nutrition targets: `shared/requirements.js` (`personalizedGoals` feeds Today, Trends and
  Meal Plan); profile fields and validation: `shared/profile.js`. Help page copy must match.

## Rules (full list: AGENT_PLAN.md section 2)

- Work on `agent/*` branches cut from the latest `dev`; reach `dev` by pull request.
  Do not stack a branch on another open PR unless it truly depends on it: stacked
  branches conflict when the first merges. Never commit to `main` or `dev`.
- The live site (Netlify) and API (Render) deploy from `main`. A release is a PR
  `dev` -> `main` titled "Release <date>", then a tag `v<yyyy.mm.dd>`.
- Push, merge, or change Netlify/Render settings only when the owner says so.
- Never rename storage keys or data formats; add optional fields with defaults
  and make `readStoredProfile`-style readers accept old data.
- Prettier only on files you changed. `AGENT_PLAN.md` and `AGENT_NOTES.md` are
  excluded: keep their tables unpadded (`| a | b |`).
- Live site: single read-only GETs only. Never fetch school sites in tests.
- Ask before: paid services or secrets, account migrations, enforcing CSP, deleting branches.
- Health or safety wording: list every new or changed sentence in the PR for owner approval.
- PR body: What changed / Why / How verified / Risk and rollback, ending with the
  Claude Code attribution line.

## Commands

- `npm test` (unit + API, ~20 s), `npm run lint`, `npm run format:check`.
- `npx playwright test <file> -g "<name>"`: run only the browser tests you touched.
- `npx playwright test --workers=6`: whole Chrome suite (~4 min). Run it once before
  opening a PR, not after every edit.
- Firefox and WebKit run in CI only (WebKit is not installed locally).
- Local API: `PORT=5000 node server/src/server.js`; client: `cd client && npx vite`.
  Stop only the processes you started (Vite leaves a child node process on Windows:
  check the port afterwards).

## CI (.github/workflows)

- `ci.yml` runs on pull requests (not on pushes, not for docs-only changes):
  lint, format, unit tests in two time zones, Chrome e2e (builds the client), and
  Firefox and WebKit journeys as two parallel jobs. `secrets.yml` always runs.
- Page checks enforce 44 px tap targets at 320 px. Fonts render taller on Windows,
  so a target can pass locally and fail in CI: give small controls 44 px of height.

## Keeping the docs short

- The pull request description is the record of a task. Do not add a progress log.
- Remove finished rows from AGENT_PLAN.md section 4; add a line to section 6 only for a release.
- A fixed issue keeps its one-line row in the AGENT_NOTES.md status index; delete its long write-up.

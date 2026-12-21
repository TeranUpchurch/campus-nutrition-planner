# Campus Nutrition Planner: start here

A student opens it on a phone, sees what their dining hall serves today that fits their
goals, and logs a meal in a tap. It is the owner's long-term personal project: it should
impress interviewers and grow toward real users, while staying free to run and easy to
maintain. Keep accounts, sync and MongoDB. Use your judgment on design and scope.

`AGENT_PLAN.md` holds owner decisions and open tasks, `AGENT_NOTES.md` numbered issues.
Both are long: search them (`grep -n "issue 56" AGENT_NOTES.md`). Remove finished rows from
the plan; a fixed issue keeps only its one-line row in the notes.

## Layout

- `client/`: Vite + React. `server/`: Express + MongoDB (CommonJS). `shared/`: ES modules used
  by both, imported as `@shared/...` in the client, by relative path in code `node --test` runs.
- Dining sources: `server/src/services/`, schools in `shared/diningSchools.js`.
- Targets: `shared/requirements.js`; profile fields: `shared/profile.js`. The Help page's copy
  must match them.

## Owner's rules

- Branch `agent/*` from the latest `main` and reach `main` by pull request, never directly.
  Every merge deploys the live site and API: tag it `v<yyyy.mm.dd>` (`.2`, `.3` that day).
- Push, merge, or change Netlify/Render settings only when the owner says so. Also ask before
  paid services or secrets, account migrations and deleting branches.
- Never rename storage keys or data formats: users keep their data in their browsers. Add
  optional fields with defaults, and keep reading old data.
- Live site: single read-only GETs, no accounts. Tests never contact a school's site.
- Before adding a school, check its menu host's robots.txt and terms, record them in
  `docs/DATA_SOURCES.md`, and skip it if they forbid automated reading.
- List every new or changed health or safety sentence in the PR for the owner's approval.
- Logic changes come with a test that fails without them. Keep each PR revertible on its own.
  PR body: What changed / Why / How verified / Risk and rollback.

## This machine

- Never open Cursor, Grok Build or another editor; run browsers headless. Git and gh open Cursor
  as their editor, so pass every message on the command line (`-m`, `--no-edit`, `--body`).
- Prefix local Playwright runs with `MONGOMS_VERSION=8.2.6` (the default MongoDB doesn't start).
- Stop only processes you started. Vite leaves a child node process: check the port afterwards.

## Commands

- `npm test` (~60 s), `npm run lint`, `npm run format:check`. Prettier only on files you changed.
- `npx playwright test <file> -g "<name>"` while working; the whole Chrome suite
  (`--workers=6`, ~4 min) once before a PR. Firefox and WebKit run in CI.
- Local API: `PORT=5000 node server/src/server.js`; client: `cd client && npx vite`.
- On deploy previews accounts and AI fail (issue 91: the API accepts writes only from the live
  origin); everything else works.
- CI checks 44 px tap targets at 320 px, and Windows renders fonts taller: give small controls
  44 px of height, or they can pass here and fail there.

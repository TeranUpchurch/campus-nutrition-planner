# Campus Nutrition Planner

[![CI](https://github.com/TeranUpchurch/campus-nutrition-planner/actions/workflows/ci.yml/badge.svg?event=pull_request)](https://github.com/TeranUpchurch/campus-nutrition-planner/actions/workflows/ci.yml)
[![Live site](https://img.shields.io/badge/live-campus--nutrition.netlify.app-2e7d32)](https://campus-nutrition.netlify.app/)

A web app that helps college students eat well on campus: today's dining hall menus with
nutrition, a food log, daily targets, and meal plans that fit around class times.

**Try it:** https://campus-nutrition.netlify.app/ (no account needed: pick a school, open
Dining, and tap **Log** on any food). It is built for phones first.

|                                                            Dining: picks for your targets                                                             |                                                                 Today: what's left                                                                  |                                                                         Meal Plan: one tap to log                                                                          |
| :---------------------------------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/dining.png" width="260" alt="Dining page on a phone: lunch picks for your targets above the menu, each with a Log button"> | <img src="docs/screenshots/today.png" width="260" alt="Today page on a phone: calories left in a ring, and protein, carbs and fat against targets"> | <img src="docs/screenshots/meal-plan.png" width="260" alt="Meal Plan on a phone: a suggested breakfast from the menu with Log as planned, Log with changes and Swap meal"> |

Screenshots use the app's synthetic test menu (`npm run screenshots` regenerates them).

**How it's built:** I build this with [Claude Code](https://claude.com/claude-code) as an
AI coding assistant. I decide what the app does and merge every change myself; each one
arrives as a pull request with tests and has to pass CI, including browser tests in
Chrome, Firefox and WebKit. The assistant's working rules are in [CLAUDE.md](CLAUDE.md).

## Features

- **Campus Dining:** menus for 27 schools, read from each school's public menu pages or
  feeds. Search, filter by meal or dietary label, and open any food's nutrition.
- **Log Food:** dining foods, a USDA common-food search, barcodes, or manual entry. Undo,
  recent and saved foods, water and activity.
- **Today and Trends:** calories and macros against your targets, the week at a glance,
  and 7- and 30-day trends.
- **Targets:** calculated from your profile, using Mifflin-St Jeor energy, protein and carbs
  per kg from sports-nutrition research, and US Dietary Reference Intakes. You can also set
  your own calories and macros. The Help page explains the maths and sources.
- **Meal Plan:** today's and the week's meals from real menus, timed around your schedule.
- **Optional AI:** Claude food estimates and Claude-assisted plans for signed-in students.
  They are built and tested, but switched off on the live site because the API costs money;
  the app hides them when the server has no key.
- **Accounts:** optional. Guests keep everything in the browser. Accounts sync across devices.

Stack: React 19 + Vite (`client/`), Express 5 + MongoDB (`server/`), shared ES modules
(`shared/`), Node 24.

## Architecture

```mermaid
flowchart LR
  student["Student's browser<br/>React 19 + Vite<br/>entries saved locally first"]
  netlify["Netlify<br/>static site, CSP headers,<br/>/api proxy"]
  api["Express 5 API on Render<br/>auth, sync, dining, plans"]
  db[("MongoDB Atlas<br/>accounts, sessions,<br/>synced entries")]
  schools["27 schools' public<br/>menu pages and feeds"]
  usda["USDA FoodData Central<br/>catalog, bundled"]
  off["Open Food Facts<br/>barcodes"]
  claude["Claude API<br/>food estimates, plans"]
  student --> netlify --> api
  api --> db
  api --> schools
  api --> usda
  api --> off
  api --> claude
```

Guests never touch the database: everything lives in the browser. Signing in adds sync,
which sends changed records a few seconds after each save and pulls other devices'
changes ([docs/SYNC_DESIGN.md](docs/SYNC_DESIGN.md)).

## Engineering highlights

- **Real data from many sources.** Menus for 27 schools come from several menu platforms,
  each with its own parser, normalized into one shape. Nutrition a school publishes only on
  a food's own page is fetched when the student opens or logs that food.
- **Works without an account.** Guests keep everything in the browser; signing in syncs
  the same data to MongoDB across devices, with per-account storage so accounts never mix.
- **Tested like a product.** About 400 unit and API tests, run in two time zones to catch
  date bugs, and about 230 Playwright tests in Chrome, Firefox and WebKit on every pull
  request. The end-to-end API uses a throwaway database and never contacts a school site.
  An automated usability test plays a first-time student on a phone and fails CI if a
  core task takes more taps than its budget.
- **Accessible.** axe scans on every page, 44 px tap targets checked at 320 px wide,
  keyboard paths, and reduced motion respected.
- **Secure by default.** scrypt password hashing, httpOnly session cookies, writes accepted
  only from the site's own origin, rate limits, Helmet headers, an enforced Content Security
  Policy that every browser test runs under, secret scanning and Dependabot.
- **Free to run.** Netlify (client), Render's free tier (API, kept awake by a free
  UptimeRobot monitor that also alerts on downtime) and MongoDB Atlas's free tier.

## Problems worth a closer look

Each pull request explains the problem, the root cause, the fix and how it was verified.

- **Sign-out could lose an entry** ([#64](https://github.com/TeranUpchurch/campus-nutrition-planner/pull/64)).
  Changes sync a few seconds after saving; signing out inside that window and removing
  this browser's copy deleted an entry the account never got. A flaky account test, failing
  on a stray 401, led to it. Sign-out now flushes pending changes and pauses sync first.
- **Enforcing a Content Security Policy without breaking the site** ([#60](https://github.com/TeranUpchurch/campus-nutrition-planner/pull/60)).
  Report-only first, every live page checked, then every browser test runs under the
  enforced policy so a change that would be blocked fails CI.
- **Recommendations from messy real menus** ([#54](https://github.com/TeranUpchurch/campus-nutrition-planner/pull/54), [#59](https://github.com/TeranUpchurch/campus-nutrition-planner/pull/59)).
  Ranking foods by protein per calorie first picked salad-bar toppings and sausage. A
  200 kcal minimum and at least 15% of calories from protein, checked against real menus
  from many schools, fixed that.
- **A QA sweep of every control** ([#62](https://github.com/TeranUpchurch/campus-nutrition-planner/pull/62)).
  A dropdown hidden under the phone tab bar (z-index and an unbounded height), a double
  click logging twice, and focus hidden under fixed bars, each with a test that keeps it
  fixed.

## Setup

Requirements: Node 24 (from `.nvmrc`; use `nvm use` or `fnm use`), npm 10+, and a free
MongoDB Atlas database for accounts. Dining and food search work without one.

```bash
npm install                            # from the repo root only
cp server/.env.example server/.env     # then fill in MONGO_URI
npm run dev                            # API on :5000, client on :5173
```

Full walkthrough: [docs/SETUP.md](docs/SETUP.md).

## Commands

| Command                                 | What it does                                                                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                           | API and client with reload (`dev:server`, `dev:client` for one)                                                                              |
| `npm test`                              | Unit and API tests in client, server and shared (`test:dining`, `test:auth`, ... for one area)                                               |
| `npm run lint` / `npm run format:check` | ESLint and Prettier                                                                                                                          |
| `npm run build`                         | Production client build in `client/dist`                                                                                                     |
| `npm run test:e2e`                      | Playwright in Chrome. It starts its own API with a throwaway database and an AI stand-in, so it needs no `.env` and contacts no school site. |
| `npm run screenshots`                   | Regenerates the README screenshots in `docs/screenshots` from the synthetic test menu                                                        |

## Layout

```
client/   React app: pages/, components/, hooks/, data/ (pure logic), services/ (API calls)
server/   Express API: routes/, middleware/, models/, services/ (dining sources, planner)
shared/   used by both: targets, food log, planner, profile, dining schools
e2e/      Playwright tests; support/ has the test API and menus
docs/     setup, API, accounts, sync, planner, security, operations, data sources
```

## Data and credits

- Dining menus and nutrition: each school's own published menus, checked against its
  `robots.txt` ([docs/DATA_SOURCES.md](docs/DATA_SOURCES.md)).
- Common foods: [USDA FoodData Central, FNDDS 2021–2023](https://fdc.nal.usda.gov/download-datasets/)
  (CC0). To regenerate the catalog, run
  `node server/scripts/importCommonFoods.js <surveyDownload.json>`.
- Barcodes: Open Food Facts. AI estimates and plans: Claude, by Anthropic.
- Design adapted from Paperpillar's Property Management Dashboard UI Kit. Font: Plus Jakarta
  Sans (SIL Open Font License), self-hosted.

Contributor and agent rules: [CLAUDE.md](CLAUDE.md).

## License

[MIT](LICENSE). Third-party data, fonts and design credited above keep their own licenses.

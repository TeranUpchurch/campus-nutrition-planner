# Campus Nutrition Planner

[![CI](https://github.com/TeranUpchurch/campus-nutrition-planner/actions/workflows/ci.yml/badge.svg?event=pull_request)](https://github.com/TeranUpchurch/campus-nutrition-planner/actions/workflows/ci.yml)
[![Live site](https://img.shields.io/badge/live-campus--nutrition.netlify.app-2e7d32)](https://campus-nutrition.netlify.app/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**See what your dining hall serves today, pick what fits your goals, and log it in one tap.**

A full-stack web app for college students: real menus from 25 schools, a food log, personal
nutrition targets, and meal plans that fit around class times. Built with React, Express and
MongoDB, and designed for phones first.

**[Try it live](https://campus-nutrition.netlify.app/)**. No account needed: pick a school, open
Dining, and tap **Log** on any food. Halls close over breaks; if yours is closed, **Log** in the
tab bar has common foods to try.

<p align="center">
  <img src="docs/screenshots/dining.png" width="250" alt="Dining page on a phone: lunch picks for your targets above the menu, each with a Log button">
  <img src="docs/screenshots/today.png" width="250" alt="Today page on a phone: calories left in a ring, and protein, carbs and fat against targets">
  <img src="docs/screenshots/meal-plan.png" width="250" alt="Meal Plan on a phone: a suggested breakfast from the menu with Log as planned, Log with changes and Swap meal">
</p>
<p align="center"><sub>Dining, Today and Meal Plan, shown with a made-up test menu.</sub></p>

## At a glance

|              |                                                                                                                |
| ------------ | -------------------------------------------------------------------------------------------------------------- |
| **Frontend** | React 19, Vite, plain CSS with light and dark themes                                                           |
| **Backend**  | Node 24, Express 5, MongoDB (Mongoose)                                                                         |
| **Data**     | 25 schools' menus from HTML pages, JSON and XML feeds, normalized into one shape; USDA and Open Food Facts     |
| **Testing**  | About 400 unit and API tests and 240 Playwright browser tests, with accessibility scans, on every pull request |
| **Delivery** | Pull requests only, required CI, deploy previews, tagged releases, documented rollback                         |
| **Hosting**  | Netlify, Render and MongoDB Atlas, all on free plans                                                           |

## Problems worth a closer look

Each pull request explains the problem, the root cause, the fix and how it was verified.

- **A dropdown that stayed hidden after it was "fixed"** ([#78](https://github.com/TeranUpchurch/campus-nutrition-planner/pull/78)).
  The first fix passed every test and still failed for real users. The tests ran with reduced
  motion, so they never met the cause: an entrance animation that left each card in its own
  stacking context for good. The layering tests now run with motion on.
- **Signing out could lose an entry** ([#64](https://github.com/TeranUpchurch/campus-nutrition-planner/pull/64)).
  Changes sync a few seconds after saving. Signing out inside that window, and removing this
  browser's copy, deleted an entry the account never received. A flaky test with a stray 401 led
  to it. Sign-out now sends pending changes first.
- **Useful suggestions from messy real menus** ([#54](https://github.com/TeranUpchurch/campus-nutrition-planner/pull/54), [#59](https://github.com/TeranUpchurch/campus-nutrition-planner/pull/59)).
  Ranking by protein per calorie first suggested salad-bar toppings and sausage. A calorie
  minimum and a protein share, checked against real menus from many schools, fixed that.
- **A Content Security Policy that can't quietly break the site** ([#60](https://github.com/TeranUpchurch/campus-nutrition-planner/pull/60)).
  Report-only first, then enforced, with every browser test running under the real policy.

## Features

- **Campus Dining:** today's menus with nutrition, search, dietary labels, and picks that fit
  the calories you have left. It says when a hall is closed for a break.
- **Log Food:** dining foods, USDA common foods, barcodes or manual entry, with undo, favorites
  and saved meals.
- **Today and Trends:** calories, macros, vitamins and minerals against your targets, plus water,
  activity and an optional weight log.
- **Targets:** calculated from your profile with published formulas, with safe minimums. The
  Help page explains the maths and the sources.
- **Meal Plan:** a day or a week of meals from real menus, timed around your classes.
- **Accounts are optional:** guests keep everything in their browser; signing in syncs devices.
- **AI, switched off:** Claude food estimates and meal plans are built and tested, but off on the
  live site because the API costs money. The app hides them when the server has no key.

## Architecture

```mermaid
flowchart LR
  student["Student's browser<br/>React 19 + Vite<br/>entries saved locally first"]
  netlify["Netlify<br/>static site, CSP headers,<br/>/api proxy"]
  api["Express 5 API on Render<br/>auth, sync, dining, plans"]
  db[("MongoDB Atlas<br/>accounts, sessions,<br/>synced entries")]
  schools["25 schools' public<br/>menu pages and feeds"]
  usda["USDA FoodData Central<br/>catalog, bundled"]
  off["Open Food Facts<br/>barcodes"]
  claude["Claude API<br/>optional, off"]
  student --> netlify --> api
  api --> db
  api --> schools
  api --> usda
  api --> off
  api -.-> claude
```

- **Local first.** Every entry is saved in the browser at once. For signed-in students, sync
  sends changes a few seconds later and pulls in other devices' changes
  ([design](docs/SYNC_DESIGN.md)).
- **Shared logic.** Targets, food-log math and the planner live in `shared/`, so the client and
  server can't disagree.
- **Resilient sources.** Menus are cached for 5 minutes, and the last good copy is shown when a
  school's site is down.

## Quality, security and privacy

- **Tests:** unit and API tests run in two time zones to catch date bugs. The full browser suite
  runs in Chrome and the main journeys also run in Firefox and WebKit. An automated usability
  test fails CI if a core task takes a first-time student more taps than its budget.
- **Accessibility:** axe scans, keyboard paths, 44 px tap targets at 320 px wide, and reduced
  motion respected.
- **Security:** scrypt password hashes, httpOnly session cookies, origin checks on every write,
  rate limits, an enforced Content Security Policy, secret scanning, and pinned CI actions.
  To report a problem, see [docs/SECURITY.md](docs/SECURITY.md).
- **Privacy:** no ads and no trackers. Guests' entries are stored only in their browser; making a
  meal plan sends what it needs to the server, which doesn't keep it. Students can download
  their data or delete their account in the app.
- **Respectful data use:** the server names itself in every request, reads each school's
  `robots.txt` daily, and stops reading a school that says no
  ([sources and rules](docs/DATA_SOURCES.md)).

## How it's built

I build this with [Claude Code](https://claude.com/claude-code) as an AI coding assistant. I
decide what the app does and merge every change myself. Each one arrives as a pull request and
has to pass CI. The assistant's working rules are in [CLAUDE.md](CLAUDE.md).

## Run it locally

You need Node 24 (`.nvmrc`) and npm. Dining and food search work without a database; accounts
need a free MongoDB Atlas one.

```bash
npm install                            # from the repo root only
cp server/.env.example server/.env     # add MONGO_URI for accounts
npm run dev                            # API on :5000, client on :5173
```

| Command                                 | What it does                                                               |
| --------------------------------------- | -------------------------------------------------------------------------- |
| `npm test`                              | Unit and API tests in client, server and shared                            |
| `npm run test:e2e`                      | Playwright in Chrome, with its own throwaway database and no outside calls |
| `npm run lint` / `npm run format:check` | ESLint and Prettier                                                        |
| `npm run build`                         | Production client build                                                    |
| `npm run screenshots`                   | Regenerates the screenshots above                                          |

```
client/   React app: pages, components, hooks, data (pure logic), services (API calls)
server/   Express API: routes, middleware, models, services (dining sources, planner)
shared/   used by both: targets, food log, planner, profile, dining schools
e2e/      Playwright tests; support/ has the test API and menus
docs/     guides: setup, API, accounts, sync, planner, security, operations, data sources
```

More detail: [setup](docs/SETUP.md), [API](docs/API.md), [planner](docs/PLANNER.md),
[operations](docs/OPERATIONS.md), [design decisions](docs/DECISIONS.md).

## Credits and license

- Dining menus and nutrition belong to the schools and their dining services. This is an
  independent, non-commercial student project, not affiliated with or endorsed by them.
- Common foods: [USDA FoodData Central](https://fdc.nal.usda.gov/) (CC0). Barcodes:
  [Open Food Facts](https://world.openfoodfacts.org/) (ODbL).
- Design adapted from Paperpillar's Property Management Dashboard UI Kit (Figma Community,
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Font: Plus Jakarta Sans (SIL OFL).

Targets and suggestions are general information, not medical advice.

Code: [MIT](LICENSE). The data, font and design above keep their own licenses.

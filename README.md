# Campus Nutrition Planner

A web app that helps college students eat well on campus: today's dining hall menus with
nutrition, a food log, daily targets, and meal plans that fit around class times.

Live: https://campus-nutrition.netlify.app/

|                                                            Dining: picks for your targets                                                             |                                                                 Today: what's left                                                                  |                                                                         Meal Plan: one tap to log                                                                          |
| :---------------------------------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/dining.png" width="260" alt="Dining page on a phone: lunch picks for your targets above the menu, each with a Log button"> | <img src="docs/screenshots/today.png" width="260" alt="Today page on a phone: calories left in a ring, and protein, carbs and fat against targets"> | <img src="docs/screenshots/meal-plan.png" width="260" alt="Meal Plan on a phone: a suggested breakfast from the menu with Log as planned, Log with changes and Swap meal"> |

Screenshots use the app's synthetic test menu (`npm run screenshots` regenerates them).

## Features

- **Campus Dining:** menus for 27 schools, read from each school's public menu pages or
  feeds. Search, filter by meal or dietary label, and open any food's nutrition.
- **Log Food:** dining foods, a USDA common-food search, barcodes, AI estimates for
  signed-in students, or manual entry. Undo, recent and saved foods, water and activity.
- **Today and Trends:** calories and macros against your targets, the week at a glance,
  and 7- and 30-day trends.
- **Targets:** calculated from your profile, using Mifflin-St Jeor energy, protein and carbs
  per kg from sports-nutrition research, and US Dietary Reference Intakes. You can also set
  your own calories and macros. The Help page explains the maths and sources.
- **Meal Plan:** today's and the week's meals from real menus, timed around your schedule.
  Signed-in students can get Claude-assisted plans.
- **Accounts:** optional. Guests keep everything in the browser. Accounts sync across devices.

Stack: React 19 + Vite (`client/`), Express 5 + MongoDB (`server/`), shared ES modules
(`shared/`), Node 24.

## Engineering highlights

- **Real data from many sources.** Menus for 27 schools come from several menu platforms,
  each with its own parser, normalized into one shape. Nutrition a school publishes only on
  a food's own page is fetched when the student opens or logs that food.
- **Works without an account.** Guests keep everything in the browser; signing in syncs
  the same data to MongoDB across devices, with per-account storage so accounts never mix.
- **Tested like a product.** 336 unit and API tests, run in two time zones to catch date
  bugs, and about 210 Playwright journeys in Chrome, Firefox and WebKit on every pull
  request. The end-to-end API uses a throwaway database and never contacts a school site.
- **Accessible.** axe scans on every page, 44 px tap targets checked at 320 px wide,
  keyboard paths, and reduced motion respected.
- **Secure by default.** scrypt password hashing, httpOnly session cookies, writes accepted
  only from the site's own origin, rate limits, Helmet headers, an enforced Content Security
  Policy that every browser test runs under, secret scanning and Dependabot.
- **Free to run.** Netlify (client), Render's free tier (API, kept awake by a scheduled
  GitHub workflow) and MongoDB Atlas's free tier.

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

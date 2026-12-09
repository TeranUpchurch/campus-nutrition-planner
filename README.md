# Campus Nutrition Planner

A MERN stack web app that helps college students eat well on campus.

**What it will do:**

- Show recommended meals for the day (breakfast, lunch, dinner, snacks).
- Let students browse campus dining options and log what they ate.
- Log Food flow: the + button on a Dashboard meal card opens Log Food pre-set to that meal. Choose a common or dining food, or enter one manually. Review portions and save it. Opening Log Food directly lets you choose the meal.
- Keep a weekly schedule of classes, work shifts, workouts, and other events.

**What works right now:**

- Meal Plan (`/meal-plan`) shows automatically generated plans for today and the rest of the week using available campus menus, the profile, schedule, and food log. Opening the Dashboard or Meal Plan starts generation and refreshes dates affected by food-log changes. Swap meals, keep favorites, and review actual portions before logging. The weekly schedule combines meals with classes and other events, clips meals to free time, and labels unavoidable conflicts. Claude recommendations fall back to the menu-based planner when AI is unavailable. Plans are saved separately in this browser for each account and guests. See [Planner setup and behavior](docs/PLANNER.md).

- Account signup (`/signup`), sign in (`/login`), automatic session restoration, and sign out. Accounts and seven-day sessions are stored in MongoDB; passwords use salted scrypt hashes and session tokens stay in HttpOnly cookies. Public pages remain available to guests. Nutrition profiles, schedules, and food logs are still browser-local and are separated by account; existing guest data is preserved separately. Cloud syncing of nutrition data is the next step.
- Home dashboard showing today's logged meals and nutrition totals, with zero totals and an empty meal state before logging. A personal metrics summary shows the saved age, sex, height (cm), weight (kg), activity level, and weight goal, with a link to edit the profile. Incomplete profiles show a setup prompt. Daily dates follow the selected campus timezone.
- Profile screen (`/profile`) with age, sex, height (cm or ft/in), weight (kg or lb), activity level, weight goal, eating pattern, health focus, and restriction checkboxes — saved to localStorage, no backend needed.
- Schedule screen (`/schedule`) with recurring weekdays, event names/types, same-day start/end times, and optional locations. Add, edit, and delete events, view a sorted weekly agenda, and see overlap warnings. Saved to localStorage (`cnp.schedule.v1`); meal planning uses recurring events to find free eating windows.
- Campus Dining (`/dining`) supports University of the Pacific (The Marketplace), UT Austin (J2 Dining), UC Davis (Tercero Dining Commons), UCLA (De Neve Dining), and Harvard (Annenberg Hall). The browser saves the school in `cnp.school.v1`. Search and filter the dated menus by food, meal, or published dietary label. UCLA and Harvard dish details load when opened or reviewed for logging.
- The Express API reads the official public dining sources without campus accounts and caches menus for five minutes. It marks unavailable nutrition and serves a labeled stale menu after a failed refresh when one is available. The planner uses published meal service windows and nutrition where it has enough data. Public dining lookup works when MongoDB is disconnected.
- Dashboard goals personalize from the saved profile: Mifflin-St Jeor BMR x activity = TDEE (+/- goal adjustment) for calories, weight/activity/diet-based protein with AMDR carbs + fat, and age/sex DRI tables for all 29 micronutrients (vegan/vegetarian iron + zinc bumps, low-sodium cap). With no saved profile, general-adult defaults apply.
- Shows serving-scaled daily nutrition totals (macros, micros, calories) next to daily goals. Only entered or exact published amounts contribute; unknown values are marked rather than treated as zero.
- A compact icon sidebar on desktop and labeled bottom navigation on phones link to every page. Shared headers and the dashboard cards follow the Paperpillar template's warm neutral palette, General Sans typography, and muted green/pastel accents.
- Light, Dark, and System themes are available from the page header and sign-in screens. System follows the device appearance by default; a selected theme is saved in this browser, stays in sync across tabs, and applies before the page paints.
- Dashboard + buttons link to Log Food with the meal carried as `?meal=<id>` (e.g. `/log?meal=breakfast`).
- Log Food (`/log`): search common foods and prepared dishes, look up campus dining foods by school and date, or enter a food and its nutrition manually. Review serving size and quantity, choose a log date and breakfast/lunch/dinner/snacks, edit entries, remove with undo, and browse daily history. Every dining card also links directly to its food review screen.
- Food logs are saved to localStorage (`cnp.foodLog.v1`) and shared across routes and browser tabs. Failed writes show an error without reporting success. Common and dining entries retain a source and nutrition snapshot, so saved logs remain available when the catalog or live menu changes. This is browser-local storage until account-backed logging is implemented.
- Log Food shows up to six distinct recent foods from the current account's log. **Log again** opens a review using today's campus date, the selected meal (or the food's previous meal), and its saved serving and nutrition snapshot. Adjust the date, meal, or servings before saving a new entry; the historical entry is preserved. Repeating dining foods does not check current menu availability.
- A footer indicator (`Service online` / `Service offline`) that shows whether the React client can reach the Express API.
- A health-check API (`/api/status`, `/api/health`) connected to MongoDB Atlas.

Stack: MongoDB Atlas + Express 5 + React 19 (Vite 8) + Node.js.

## Common food catalog

Common Foods uses [USDA FoodData Central, FNDDS 2021–2023](https://fdc.nal.usda.gov/download-datasets/), published under [CC0](https://fdc.nal.usda.gov/api-guide/#licensing). The API searches a bundled catalog without a USDA API key or MongoDB connection. Logged values are estimates for the selected USDA food and portion.

To regenerate the catalog, extract `surveyDownload.json` from the FNDDS 2021–2023 JSON download dated October 31, 2024, then run `node server/scripts/importCommonFoods.js /path/to/surveyDownload.json` from the repository root. The importer retains foods with calorie data, portion weights, and the nutrients supported by CNP.

## Visual design reference

The interface adapts [Paperpillar's Property Management Dashboard UI Kit](https://www.figma.com/design/Ays3Ts2cE9D0XrmPkORA5D/Property-Management-Dashboard-UI-Kit---Paperpillar--Community-?node-id=5-3) to campus nutrition. Navigation icons are original SVG components; no template illustrations are reused. [General Sans](https://www.fontshare.com/fonts/general-sans) loads through Fontshare's official CSS/CDN with a system-font fallback. The shared shell lives in `App.css`, `Navbar`, and `PageHeader`; design tokens are in `styles/index.css`, and common form/dining/schedule styling is in `styles/page-theme.css`.

## Requirements & Setup

You need:

- Node.js 24 via a version manager (`nvm` / `fnm` reads `.nvmrc`) — enforced by `engines` + `engine-strict=true`
- npm >= 10 (`npm --version`)
- Git
- A free MongoDB Atlas account for database-backed features (public dining lookup works without it)

Install a Node version manager once (pick one):

```powershell
winget install Schniz.fnm        # fast, cross-platform
# or
winget install CoreyButler.NVMforWindows
```

```bash
# macOS / Linux
# nvm: https://github.com/nvm-sh/nvm
# fnm: https://github.com/Schniz/fnm
```

Setup from the repo root:

```bash
git clone <repo-url>
cd campus-nutrition-planner
nvm use            # or: fnm use — installs/switches to Node 24 from .nvmrc
npm install            # always from the root, never inside client/ or server/
Copy-Item server/.env.example server/.env   # then fill in your MONGO_URI
npm run dev            # runs API on http://localhost:5000 + client on http://localhost:5173
```

Open http://localhost:5173. The `Service online` footer confirms the client can reach Express; `/api/health` reports MongoDB connectivity separately.

Other useful commands (all from the root):

- `npm run dev:server` — API only
- `npm run dev:client` — client only
- `npm run build` — production build into `client/dist`
- `npm run lint` — check client + server for errors
- `npm run test:planner` — check meal selection, timing, restrictions, source snapshots, saved plans, AI failure handling, and the protected generation API
- `npm run test:schedule` — check schedule validation, overlap detection, and day grouping
- `npm run test:dining` — check dining parsing, caching/failure behavior, API routes, school lookup, and food filters
- `npm run test:food-log` — check log validation, serving calculations, nutrition unit mapping, source snapshots, and stored history
- `npm run test:auth` — check account validation, password hashing, login/logout, session rotation/expiry, CSRF protection, rate limiting, and separate browser storage for each account

Full walkthrough (Atlas passwords, IPs, ports): see `docs/SETUP.md`.

## Project Layout

```
.
├── client/                # Vite + React front end
│   └── src/
│       ├── components/    # Navbar, MealCard, NutritionSummary, NutrientProgressRow,
│       │                  #   MicronutrientGroup, MicronutrientSection, ApiStatus
│       ├── pages/         # Dashboard.jsx, CampusDining.jsx, LogFood.jsx, Profile.jsx, Schedule.jsx,
│       │                 # PlaceholderPage.jsx
│       ├── data/          # nutrients.js (registry), foodLog.js (entry validation + totals),
│       │                  #   profile.js (schema), requirements.js (goal engine), schedule.js, dining.js
│       ├── hooks/         # useProfile.js, useSchedule.js, useDiningMenu.js, useFoodLog.js, useCampusToday.js
│       ├── services/      # api.js (the only place axios is used)
│       └── utils/         # constants.js (app name, API routes), navigation.js (routes + nav links)
├── server/                # Express + Mongoose API
│   └── src/
│       ├── config/        # env.js, db.js
│       ├── routes/        # statusRoutes.js, diningRoutes.js
│       ├── services/      # diningService.js (fetch/cache), bonAppetitParser.js
│       ├── data/          # diningSchools.js (supported schools and source URLs)
│       ├── controllers/   # statusController.js
│       ├── middleware/    # notFound.js, errorHandler.js
│       └── app.js / server.js
└── docs/                  # SETUP.md, API.md, DECISIONS.md
```

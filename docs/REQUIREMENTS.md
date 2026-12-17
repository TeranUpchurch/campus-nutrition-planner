# Original requirements and where they stand

> Historical: the original class requirements and how the app met them. Since
> 2026-12-13 this is a personal project; `AGENT_PLAN.md` holds current decisions.

The course documents for COMP 195 (September 2026: Senior Project Proposal,
Curiosity Investigation, Initial Requirements Analysis, Initial System Design and
Initial Test Document) set out what the app should do. They lived in `docs/` as
PDF and PowerPoint files until 2026-12-07; this page keeps their requirements in a
form that can be searched, diffed and kept current. The originals remain in the
git history (any commit before the removal) and with the course submissions.

Status: **Done**, **Partly** (what is missing is named), **Not yet**, or
**Changed** (the app does it differently, on purpose).

## The problem (from the proposal and requirements analysis)

Students and staff juggle classes, work shifts, gym time and dining-hall hours, and
general nutrition apps (MyFitnessPal, Cronometer) know nothing about campus menus or
schedules. Many campuses publish nutrition data poorly or not at all. The app should
plan meals around a person's schedule, goals and the dining halls actually open to
them, and make tracking light enough to keep doing.

Primary users: on-campus students (athletes especially) and busy faculty/staff.
Other stakeholders: campus dining (menus and nutrition data), gyms, student health
and wellness, university IT.

## Functional requirements

| Requirement                                                                    | Status  | Where / notes                                                                                                              |
| ------------------------------------------------------------------------------ | ------- | -------------------------------------------------------------------------------------------------------------------------- |
| Create an account and sign in; data tied to the account                        | Done    | `docs/ACCOUNTS.md`. Sign-in is by email, not username.                                                                     |
| Password at least 8 characters                                                 | Changed | At least 12 (current guidance); "a few memorable words" hint.                                                              |
| Wrong password: say so and ask again                                           | Changed | The same message for a wrong password and an unknown email, so the form cannot reveal who has an account.                  |
| Existing email at sign-up: offer a password reset                              | Partly  | Says the account exists and links to sign-in. Password reset needs an email provider (AGENT_PLAN S14, owner decision).     |
| Reset password, change username                                                | Not yet | Needs the email provider (S14).                                                                                            |
| Preferences and goals (weight goal, dietary restrictions and preferences)      | Done    | Profile page: weight goal, diet preference, focus, restrictions.                                                           |
| Personal metrics (height, weight, ...) used in planning                        | Done    | Profile; targets from `shared/requirements.js`.                                                                            |
| New accounts prompted for goals, metrics and schedule                          | Partly  | The Dashboard prompts for a profile; a guided first-run flow is plan task H5.                                              |
| Schedule (classes, work, workouts) taken into account when planning            | Done    | Schedule page; the planner avoids busy times.                                                                              |
| Invalid input: tell the user and ask them to fix it                            | Done    | Inline errors next to each field; focus moves to the first one.                                                            |
| Dashboard: daily goals for calories, macros, micros                            | Done    | Dashboard (macros and 29 micronutrients).                                                                                  |
| Dashboard: recommended campus meals and timing                                 | Done    | Meal Plan page; the Dashboard links to it.                                                                                 |
| Meals grouped as breakfast, lunch, dinner, snacks, pre/intra-workout           | Partly  | Breakfast, lunch, dinner and snacks. No workout-meal category yet.                                                         |
| Log a recommended meal; reject it or log something else                        | Done    | Meal Plan: "Log as planned", "Log with changes", "Swap meal", "Keep this meal"; Log Food for anything else.                |
| Search common foods, choose a quantity, edit or delete a logged food           | Done    | Log Food (USDA-based common food catalog).                                                                                 |
| Enter a food manually                                                          | Done    | Log Food, "Manual entry".                                                                                                  |
| Daily totals update as food is logged                                          | Done    | Dashboard and Meal Plan's projected day.                                                                                   |
| Campus dining menus and hours, with all published nutrition                    | Done    | Campus Dining (Pacific's Bon Appétit menu; other schools as sources allow, `docs/DATA_SOURCES.md`).                        |
| Change school                                                                  | Done    | Campus Dining's school picker.                                                                                             |
| Two columns on wide screens (meals beside metrics), stacked on narrow screens  | Changed | Separate Dashboard, Meal Plan and Log pages with a side bar on desktop and a bottom bar on phones; checked at 320-1440 px. |
| Extension: ask the AI to adjust goals or explain metrics                       | Not yet | The AI only picks meals (`docs/PLANNER.md`).                                                                               |
| Extension: schedule shown on the dashboard                                     | Partly  | Shown on Meal Plan's week view, not on the Dashboard.                                                                      |
| Proposal extensions: workout planning, nutrient bioavailability, barcode scans | Not yet | Not planned yet.                                                                                                           |

## Non-functional requirements

| Requirement                                               | Status  | Where / notes                                                                                                             |
| --------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| Data encrypted in transit (HTTPS/TLS)                     | Done    | Netlify and Render serve HTTPS; the API sends HSTS (Helmet). Passwords are hashed (scrypt); sessions in HttpOnly cookies. |
| Meal plan in under 10 seconds; pages in under 3 seconds   | Done    | The plan request has a 9 s total budget and falls back to the menu-based plan; Render cold starts are the exception.      |
| MERN stack                                                | Done    | MongoDB Atlas, Express 5, React 19, Node.                                                                                 |
| An LLM for meal planning (Claude, GPT, Gemini or similar) | Done    | Claude (`server/src/services/claudePlanner.js`), with a menu-based plan when AI is off or fails.                          |
| A registered domain                                       | Not yet | Uses the Netlify and Render addresses (owner decision).                                                                   |
| Works in any modern browser on computer or phone          | Done    | Tested in Chrome, Firefox and WebKit (Safari's engine) at phone and desktop sizes.                                        |

## Test plan (from the Initial Test Document)

| Area                                                        | How it is covered now                                                                                     |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Portability across devices                                  | Playwright: every page at 320, 375, 768 and 1280 px, plus Firefox and WebKit at iPhone size.              |
| Accessibility                                               | axe (WCAG A/AA) on every page, keyboard-only journeys, 44 px tap targets.                                 |
| Appearance                                                  | Screenshot reviews at phone and monitor sizes (AGENT_NOTES); outside users not asked yet (plan task H11). |
| Performance                                                 | Plan time budget tests; slow and hung request tests.                                                      |
| Input fields and interactive features                       | `e2e/journeys.spec.js`, `e2e/features.spec.js` and unit tests for each validator.                         |
| Data stored and sent securely; account creation and sign-in | `server/tests/auth.test.js`, `e2e/accounts.spec.js` (cookie flags, lockout, sessions ended elsewhere).    |
| LLM backend                                                 | Server tests of the AI request and every failure path; e2e with a local stand-in for the Claude API.      |
| Clear messages for user input errors                        | Unit and e2e tests for each form's errors.                                                                |
| Developer errors logged without private data                | Request log and error handler tests; `docs/SECURITY.md`.                                                  |

## Research questions (Curiosity Investigation)

The interview guide asked students how they decide what to eat between classes,
what they wish they knew before choosing food, how hours and location shape their
choices, which nutrition facts they look at, how allergies and goals matter, what
makes a tool worth returning to, and what personal information they would share.
Priority questions: what designers misunderstand about students' real routines,
which nutrition information they actually use, and what works or frustrates them in
current tools. The answers were not recorded in the repository; plan task H11
(a usability round with 5 students) is the place to collect them.

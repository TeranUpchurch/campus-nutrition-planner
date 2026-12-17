# Redesign plan: a top-tier campus nutrition app

> Historical: this redesign shipped in December 2026 (releases #33 and #39). Kept for the
> reasoning; the code is the source of truth.

The owner asked (2026-12-10) to make the site "an amazing, top of the line
nutrition site": the best visuals and user experience, taking ideas from the
best current apps and sites, keeping the core ideas but changing anything that
isn't up to par, boldly. This is the working plan. Each phase ships as its own
PR into `dev`; while the owner is away the PRs are **stacked** (each builds on
the one before), so merge them in order.

The everyday flow work in `docs/UX_PLAN.md` (phases 1–2f) is the base this
builds on; its rules (spacing roles, number rounding, never punitive) still
hold.

## What the best apps do (research, December 2026)

| Pattern                                                                                                                                                                    | Who does it                                      | What we take                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **"Remaining" is the headline**, not "eaten": the day's summary leads with what's left of the goal, with eaten and goal as supporting numbers.                             | MyFitnessPal, Lifesum, Yazio, MacroFactor        | Home's summary leads with calories left. Over the goal is shown neutrally ("Goal reached · 120 over"), never red.                                         |
| **One search to log anything**: a single search box with Recent / Saved / Database tabs, and one-tap add of the default serving without leaving the results ("multi-add"). | MacroFactor, Cronometer, Lifesum                 | Log opens on a search-first "Add food" panel; Recent foods become the first tab instead of a separate card; one-tap add stays.                            |
| **Diary grouped by meal with subtotals**: each meal shows its own calories, the entries are compact rows, and the add button belongs to the meal.                          | MyFitnessPal, Yazio, Cronometer                  | Home and Log show per-meal calorie subtotals; entries stay compact rows.                                                                                  |
| **Learns your go-to foods by time of day.**                                                                                                                                | MacroFactor                                      | Recent foods are ordered for the current meal (breakfast foods in the morning).                                                                           |
| **Few, purposeful micro-interactions**: confirm an action, show progress, explain what changed. Motion that respects reduced-motion.                                       | 2026 web guidance (Material, Apple HIG, web.dev) | Ring and bars animate to new values; route changes cross-fade with the native View Transitions API; toasts slide; all off under `prefers-reduced-motion`. |
| **Quiet restraint**: neutral surfaces, one accent, hairline borders, generous whitespace, numbers in tabular figures.                                                      | Linear, Apple Health, MacroFactor                | Refined tokens: hairline borders, two elevation levels, tabular numerals for all nutrition figures, a type scale.                                         |
| **Labelled desktop sidebar** with the product name, sections and account at the bottom.                                                                                    | Linear, Notion, Vercel, MacroFactor web          | The icon-only rail ("CNP") becomes a labelled sidebar on laptops; icons-only stays for mid widths; the phone tab bar stays.                               |
| **Status at a glance** for places: "Open now · until 2:00 pm".                                                                                                             | Google Maps, campus dining apps                  | Dining shows an open/closed chip for the selected hall.                                                                                                   |
| **Dark mode is a first-class theme**, designed, not inverted.                                                                                                              | Everyone                                         | Every new component is checked in light and dark.                                                                                                         |

Sources are listed at the end.

## What isn't up to par today (walkthrough 2026-12-10, every page, 390 px and 1280 px, light and dark)

| #   | Where      | Problem                                                                                                                                                                                                          |
| --- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Shell      | Desktop sidebar is an icon-only rail with an unexplained "CNP" caption; nothing tells you where you are except a dark square. Secondary pages (Schedule, Trends, Weight) have no place in it.                    |
| R2  | Shell      | The laptop header carries a search pill, a calendar button, Sign in and a theme dropdown: four controls competing with the page title.                                                                           |
| R3  | Home       | Called "Dashboard" (a developer word). The day picker is a full card with a native date field _and_ a week strip. Water gets a half-width card for one number.                                                   |
| R4  | Home       | The summary shows what you ate, not what's left, so the student does the subtraction. Meals show no calorie subtotals.                                                                                           |
| R5  | Home       | "Your personal metrics" (age, sex, height…) repeats Profile on the page you open every day.                                                                                                                      |
| R6  | Log        | About 8 phone screens long: meal + date card, Recent foods card, a source switcher card, then the day's log with a second copy of totals and water, then activity and notes. Recent foods sit apart from search. |
| R7  | Dining     | Food cards are tall (a card per item with a boxed nutrition table); the hours card and food-details card push down; no "open now" status.                                                                        |
| R8  | Plan       | Long cards with a lot of small print; the projected day is a wall of numbers.                                                                                                                                    |
| R9  | Profile    | One long form with checkbox tiles and target tiles; no structure for scanning ("Body", "Goal", "Diet", "Targets", "Account", "Data").                                                                            |
| R10 | Everywhere | Numbers use proportional figures, so totals jitter as they change; headings have no consistent scale; buttons come in several slightly different styles.                                                         |

## The phases (one PR each, stacked)

| Phase | PR title                        | What changes                                                                                                                                                                                                                                                                             |
| ----- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A** | Design foundation and app shell | Type scale and tabular numerals; elevation and hairline tokens; unified button styles; labelled desktop sidebar (brand, five sections, a "More" group with Schedule, Trends and Weight, theme and account at the bottom); a calmer laptop header; native view transitions between pages. |
| **B** | Today (Home)                    | Renamed "Today" with a greeting; compact week strip with a date button; summary leads with calories left; meals with per-meal subtotals; water as a slim row; personal metrics leave Home.                                                                                               |
| **C** | Log                             | Search-first "Add food" panel at the top with the meal chips and the day inline; Recent as the first tab of the source switcher, ordered by time of day; the day's diary below with meal subtotals; no second copy of totals and water.                                                  |
| **D** | Dining                          | Open/closed chip; sticky meal tabs; compact food rows (name, kcal, macros, Log); filters in one row; hours and food-details folded under the menu.                                                                                                                                       |
| **E** | Plan                            | Calmer hero; meal cards as a timeline; the projected day as the same bars as Home.                                                                                                                                                                                                       |
| **F** | Profile                         | Grouped settings sections with a section index on laptops; targets as a compact list; account and data at the end.                                                                                                                                                                       |
| **G** | Trends and Weight               | Charts redone with the dataviz method: thin marks, a legend, hover tooltips, table view, validated palette in both themes.                                                                                                                                                               |
| **H** | Sign-in, info pages, 404        | Split-screen sign-in on laptops; readable long-form type for Help, About and Privacy.                                                                                                                                                                                                    |
| **I** | Motion and feedback             | Ring and bar transitions, number ticks, press states, undo in the "added" toast, skeletons that match the new layouts.                                                                                                                                                                   |
| **J** | Final audit                     | Contrast, focus order, 200% zoom, 320 px, dark mode, bundle size and a full test run across Chrome, Firefox and WebKit.                                                                                                                                                                  |

## Ground rules for every phase

- **Never punitive.** No red for going over; "left" turns into a neutral "goal reached".
- **No new runtime dependencies** unless a phase can't be done without one; native CSS and browser APIs first (View Transitions, `:has()`, container queries, `color-mix()`).
- **No data changes.** Storage keys and formats stay exactly as they are; nothing here touches the server's data.
- **Accessibility holds:** 44 px tap targets, AA contrast in both themes, visible focus, focus order follows the visual order (no CSS-only reordering), reduced motion respected, labels in names.
- **Every phase** runs lint, unit tests, the full Playwright suite, the secret scan, and screenshot review at 390 px and 1280 px in light and dark before its PR.
- **Wording:** any new health-related text is kept factual and short, and listed in its PR for the owner to approve.

## Progress

Each phase is a PR into `dev`, stacked on the one before, so they merge in order.

| Phase | What                                                      | PR  |
| ----- | --------------------------------------------------------- | --- |
| A     | App shell: labelled side bar, icon rail, frosted tab bar  | #23 |
| B     | Today: calories left, greeting, meal subtotals, shortcuts | #24 |
| C     | Log: two-pane layout, calmer controls                     | #25 |
| D     | Dining: kcal line, open/closed chip, protein/carbs/fat    | #26 |
| E     | Meal Plan: logged and planned bars                        | #27 |
| F     | Profile: live targets beside the form                     | #28 |
| G     | Charts and one segmented-control style                    | #29 |
| H     | 404 quick links, phone header name                        | #30 |
| I     | Press feedback, settle-in motion                          | #31 |
| J     | Audit: 320 px fixes, Firefox and WebKit, scans            | #32 |

### Audit results (phase J)

- Chrome: the full suite passes. Firefox and WebKit (iPhone 15): the user
  journeys pass; one WebKit-only console message (a cancelled sync request) is
  now ignored by the tests, as a similar Firefox one already was.
- 320 px: the header keeps only the app's mark, meal cards drop their icon and
  the date field drops its calendar icon, so nothing is cut off.
- Production bundle: main script 77.6 kB (26.9 kB gzipped), main styles 36.4 kB
  (8.0 kB gzipped).
- gitleaks: no leaks. `npm audit --omit=dev`: 4 moderate advisories, all in
  `css-what` under `cheerio` (server menu parsing). They concern untrusted CSS
  selectors; the server only uses selectors written in its own code, so there's
  no exposure. The only offered fix downgrades cheerio to 0.22 (breaking), so
  it waits for an upstream release, which Dependabot will propose.

### Design refresh (2026-12-10, `agent/design-refresh`)

The owner asked for the site to be "10x nicer to look at and use", with ideas from
the best food trackers and from Apple's sites. Values read from apple.com's
computed styles (2026-12-10): headlines 56/60 px, weight 600, slightly negative
tracking; subheads 28/32 px regular; body 17 px with -0.022em tracking; pill
buttons (980 px radius, 11 x 21 px padding) in one accent colour; the global nav
is 80% white with `saturate(180%) blur(20px)`. Food trackers praised for design
(Lifesum, MacroFactor) lead with one vivid summary, few colours and calm cards.

What changed:

- **Foundation:** near-neutral canvas (`#f5f5f2` / `#0b0e0d`), crisper body text,
  one vivid green as the primary colour (selected days, meal chips, buttons);
  every text pair checked for AA. Titles 32-44 px, weight 700, tight tracking;
  headings 600. Card radius 24 px, more padding on laptops.
- **Signature visuals:** a gradient calorie ring that fills when Today opens and
  a "kcal left" number that counts to its value; protein, carbs and fat in
  vivid colours (indigo, amber, teal); an app-icon style mark.
- **Motion:** each page's blocks settle in one after another (opacity and
  translate only); springy toasts; nav icons ease. Page changes cross-fade and
  the active tab's highlight slides to the new tab (View Transitions, which
  needed the data router in `main.jsx`; `<BrowserRouter>` ignored them). All off
  under reduced motion.
- **Quick actions** (Ctrl+K): removed 2026-12-13. Phones have no keyboard
  shortcut, and every action was one tap away already.
- **This week** on Today: calories Monday to Sunday with the target as a dashed
  line and the average over days with food.
- **Fixes:** page changes open at the top instead of gliding up from the old
  scroll position; Dining search no longer re-renders the menu on every
  keystroke; phone fields are 16 px so iPhone Safari does not zoom in.

### Left for later

- Showing the calorie summary above Water on phones without breaking focus order.
- A section index on Help and Privacy for laptops (the pages are short enough today).

## Sources

- [MacroFactor: fastest food logger (2025 FLSI update)](https://macrofactor.com/fastest-food-logger-2025/)
- [MacroFactor: new food logger workflows](https://macrofactor.com/new-food-logger/)
- [MacroFactor dashboard revamp](https://macrofactor.com/dashboard-revamp/)
- [MyNetDiary: which calorie tracker is fastest (7-day test)](https://www.mynetdiary.com/which-calorie-tracker-app-is-the-fastest.html)
- [Calorie tracker with best UI (2026)](https://calorietrackerlab.com/bestof/calorie-tracker-with-best-ui-2026/)
- [Best calorie counter app designs (2026)](https://gummble.com/categories/calorie-counter-apps)
- [The 9 best food tracking apps of 2026](https://thenutritionmagazine.com/articles/best-food-tracking-apps-2026/)
- [Netguru: web design trends 2026, what to adopt, test or skip](https://www.netguru.com/blog/top-web-design-trends)
- [UI & UX trends that will shape 2026](https://abp.io/community/articles/ui-ux-trends-that-will-shape-2026-bx4c2kow)
- [Calorie tracker app design](https://screensdesign.com/articles/calorie-tracker-app-design/)

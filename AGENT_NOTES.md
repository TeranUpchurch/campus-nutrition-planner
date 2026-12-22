# AGENT_NOTES: findings, decisions and ideas

Numbered issues ("issue 56") and lettered feature groups ("group B") referenced by code
comments and `AGENT_PLAN.md`. Search for what you need; see `CLAUDE.md` for the rules.

- Live site: https://campus-nutrition.netlify.app/ (Netlify; `/api/*` is proxied to Render).
- Stack: npm workspaces (`client` Vite + React, `server` Express + Mongoose, `shared`), Node 24.

## Status index

Issue headings below keep the label they were found with. This table is the current status: an issue is **Fixed** when every plan task that lists it is done (✓ in AGENT_PLAN), **Partly fixed** when some are, and **Open** when none are. "Needs owner" means the remaining task waits for an owner decision (copy, policy, a service or a setting). Regenerate it when plan rows change.

As of 2026-12-22 every issue is fixed, closed with the owner, accepted, or a reference note; nothing is open. Closed items and future possibilities are in AGENT_PLAN.

| Issue | Title | Status | Plan tasks |
| --- | --- | --- | --- |
| 1 | CI has failed on every recent commit (format check) | Fixed | C1, C2 |
| 2 | CI only runs one of the five test suites | Fixed | C2 |
| 3 | Node version pin blocks install on this machine | Fixed | C3 |
| 4 | Rate limiter likely sees every user as one IP behind the proxies | Fixed | S1 |
| 5 | Production auth depends on an exact `CLIENT_ORIGIN` env var on Render | Verified OK (live CORS origin is correct) | - |
| 6 | Cold starts and the 10 s client timeout | Fixed | R3, R4 |
| 7 | UC Davis dining returns an empty menu | Fixed | Q13, R5 |
| 8 | Middleware order in `server/src/app.js` (low) | Fixed (unused form parser removed; per-router parsers kept on purpose) | - |
| 9 | Session lifetime (low) | Closed: fixed 7-day sessions by design (owner, 2026-12-09) | - |
| 10 | Housekeeping (low) | Fixed (README); owner: branches and docs/ binaries | - |
| 11 | Claude planner may authenticate with the wrong header | Fixed | C4 |
| 12 | Per-IP limiters share the proxy problem from issue 4 | Fixed | S1 |
| 13 | No rate limiting on public dining and common-food routes | Fixed | S16, S6 |
| 14 | Common-food catalog read synchronously at module load | Fixed (read after the server starts) | - |
| 15 | Error handler leaks messages and input | Fixed | C5 |
| 16 | Public `/api/health` exposes uptime and environment | Fixed | R7 |
| 17 | Hard-coded planning time budgets | Fixed | R6, R7 |
| 18 | Dining service details | Fixed | R5 |
| 19 | Header search pill is squished on small phones | Fixed | U1 |
| 20 | Account error popover overlaps page content | Fixed | R4, U2 |
| 21 | Bottom tab bar is tight on small phones | Fixed | U6 |
| 22 | Meal Plan page reports layout overflow | Fixed | U7 |
| 23 | Form controls use different font sizes on mobile | Fixed | U7 |
| 24 | Whole app is blocked behind the account check | Fixed: an UptimeRobot monitor keeps the API awake, so the check answers in about a second (2026-12-17); the loading gate stays | - |
| 25 | A failed first account check makes signed-in data look gone | Fixed 2026-12-17: the last signed-in account stays in use when the check cannot reach the server (`client/src/data/lastUser.js`, test in `e2e/accounts.spec.js`) | R2 (open) |
| 26 | Extra background requests on every window focus | Fixed | R3 |
| 27 | Browser storage growth and multi-tab overwrites | Fixed: storage-full handling, export and sync; the profile form and day note follow saves from other tabs (2026-12-17); a tiny two-tab race on the food log is accepted | D1 (open), D3 (open), D5 (open) |
| 28 | Stored profile is not re-validated when read | Fixed (D5: profile normalized on read) | D5 (open) |
| 29 | Very large page components | Fixed | U11 |
| 30 | Client has almost no component or end-to-end tests | Fixed | U10 |
| 31 | Missing browser security headers on the live site | Fixed: headers in `_headers` and helmet; CSP enforced 2026-12-14, and every browser test runs under it | - |
| 32 | Account enumeration and weak password rules | Accepted: strength meter and common-password list shipped; sign-up still says an email is taken (fixing it needs email, closed with S14) | S14 (open), S8 (open) |
| 33 | Login throttling is per IP only, and can lock out everyone | Fixed | S1, S15, S4 |
| 34 | Session management gaps | Fixed (S7); a session list and `__Host-` cookie prefix are not planned | S7 (open) |
| 35 | CSRF defence is good but depends on a custom header; plan routes unprotected by the same pattern? | Fixed | S3 |
| 36 | API caching headers | Fixed (every API router sets Cache-Control) | - |
| 37 | AI planner safety and abuse controls | Fixed (S9 notice; no name, email, age or weight sent; output validated); limits reset on restart, accepted | S9 (open) |
| 38 | Allergen and diet handling is conservative, but needs clear disclaimers | Fixed (dining sidebar note, plus notes at the label filter and profile restrictions, 2026-12-09) | - |
| 39 | Third-party and supply-chain exposure | Fixed: Dependabot, `npm audit` in CI, SHA-pinned Actions, identified user agent. The css-what and parse5 alerts (via cheerio) are closed by overrides in `package.json` | C2, S10, S2, S20 (part) |
| 40 | Every signed-out page load logs a red 401 console error | Fixed | S5 |
| 41 | Every route has the same browser tab title; no focus/announcement on navigation | Fixed | U4 |
| 42 | Touch targets below recommended size | Fixed | U5 |
| 43 | Very small text | Fixed | Q4, U6 |
| 44 | Theme selector has no visible keyboard focus ring | Fixed | U3 |
| 45 | Keyboard path is long on every page | Fixed | U3 |
| 46 | Offline and slow-network behaviour | Closed (owner, 2026-12-17): it stays a website; no offline mode or install | - |
| 47 | Plan generation fires automatically and shares the IP limiter | Fixed | R6, S1 |
| 48 | API robustness results (local fuzzing) | Fixed | C5, S6 |
| 49 | Signed-in flow results (mocked session) | Reference (keep these passing) | - |
| 50 | Smaller UX papercuts seen while testing | Fixed | H6, U8 |
| 51 | "Today" can be an empty dead end late in the day | Fixed | H4 |
| 52 | Weekly view is calendar-week based, so late-week users see mostly empty days | Fixed | H4 |
| 53 | Internal/ops wording shown to end users | Fixed | H4 |
| 54 | Theme selector takes its own row on phones | Fixed | H9 |
| 55 | Choosing a school is three steps and relies on typing | Fixed | H2 |
| 56 | Dining list starts with desserts and has no "for you" ordering | Fixed (#54 picks, #56 desserts last, phone header) | - |
| 57 | Age and sex model gaps | Fixed (H8: no Lose weight under 18; Prefer not to say) | H8 (open) |
| 58 | Sign-up promise vs reality | Fixed (H1 copy; follows the sync switch since 2026-12-09) | H1 (open) |
| 59 | Dependencies: `npm audit` reports 17 advisories (3 critical, 9 high, 5 moderate); all have fixes | Fixed | S12 |
| 60 | Account pre-hijacking and fake-account risk (no email verification) | Closed with S14 (owner, 2026-12-17): no email service without an owned domain; see AGENT_PLAN "Future possibilities" | S13, S14 (open) |
| 61 | Name field accepts control characters, bidi overrides and raw HTML | Fixed | S13 |
| 62 | Sessions are unbounded | Fixed (S7: 10 sessions per account) | - |
| 63 | Password hashing is correct but CPU/memory heavy | Fixed | S15 |
| 64 | Unauthenticated callers can force upstream scraping (cache thrash) | Fixed | S16 |
| 65 | `trust proxy` pitfalls to avoid when fixing issue 4 | Reference (design warning) | - |
| 66 | Cookie parsing uses the first `cnp_session` it sees | Fixed | - |
| 67 | SPA fallback returns 200 HTML for every path | Fixed: real 404s, robots.txt, noindex not-found page. security.txt closed: GitHub private vulnerability reporting is on, and security.txt would need a yearly renewal | Q10 (part), S18 (part) |
| 68 | The Render origin is publicly reachable and bypasses Netlify | Accepted (owner, 2026-12-17): headers, rate limits and CORS live in Express; no secret proxy header | S19 (open) |
| 69 | Repository and deploy pipeline hygiene | Fixed: CODEOWNERS, gitleaks, SHA pins, `npm ci --ignore-scripts` in CI and on Render, Dependabot alerts, private vulnerability reporting, a required "CI result" check (2026-12-17) | S20 (part) |
| 70 | Shared and public computers keep the previous user's data | Fixed (S17 sign-out dialog) | S17 (open) |
| 71 | Missing security logging, alerting and an incident path | Fixed: structured logs with request ids, 500s logged with stacks, UptimeRobot alerts by email; error tracking closed (owner, 2026-12-17) | Q14 (part), S21 |
| 72 | AI prompt-injection surface | Fixed | S22 |
| 73 | Security checks that PASSED (keep them passing; turn the probes into tests) | Fixed | S23 |
| 74 | A malformed or empty API response white-screens the whole app | Fixed | Q1 |
| 75 | Failure messages are missing, misleading or developer-facing | Fixed | Q2 |
| 76 | Light theme fails WCAG AA text contrast | Fixed | Q3 |
| 77 | The browser/OS "text size" setting is mostly ignored | Fixed | Q4 |
| 78 | Form error accessibility gaps | Fixed | Q5 |
| 79 | No print stylesheet | Fixed | Q6 |
| 80 | No forced-colors / high-contrast support | Fixed | Q7 |
| 81 | No legal pages, licence or attributions | Fixed: MIT LICENSE, Privacy, About, Help and credits; a Terms page closed (owner, 2026-12-17) | Q8 (open) |
| 82 | Permission and branding risk for scraped dining data | Closed (owner, 2026-12-17): robots.txt checked per school in `docs/DATA_SOURCES.md`, "not affiliated" on About; no outreach; adding a school includes the check (CLAUDE.md) | Q9 (part) |
| 83 | SEO and link previews: nothing is set | Fixed: prerendered titles and descriptions, link preview image, sitemap | Q10 (part) |
| 84 | Browser support is undefined, and some features will fail on older devices | Fixed | Q11 |
| 85 | Date/time zone behaviour (tested in 4 zones) | Fixed | Q12 |
| 86 | UC Davis returns only 2 menu dates | Fixed | Q13 |
| 87 | Operations basics are undocumented or missing | Fixed: `docs/OPERATIONS.md`, UptimeRobot, release tags; backups closed (owner, 2026-12-17: entries also stay in each browser) | Q14 (part) |
| 88 | No in-product help, feedback or "how this works" | Fixed: About and Help; feedback button closed (owner: no feedback inbox) | Q15 (open), Q8 (open) |
| 89 | Internationalisation and units | Fixed | Q16 (part) |
| 90 | Resilience and quality checks that PASSED (keep them passing) | Reference (keep these passing) | - |
| 91 | Writes are refused from any origin except CLIENT_ORIGIN, including `vite preview` and deploy previews | Accepted: previews and `vite preview` cannot write to the production API | - |
| 92 | Nutrient rows used invalid description-list markup | Fixed | - |
| 93 | Campus Dining always opened on the first meal | Fixed | - |
| 94 | R1 (show the app before the account check) must ship together with R2 | Closed: issue 25 was fixed without R1 | - |
| 95 | Profile radio buttons were invisible in Safari | Fixed | - |
| 96 | Testing notes for the next agent | Reference | - |
| 97 | The favicon is still the Vite starter logo | Fixed: the leaf favicon shipped | - |
| 98 | Meal Plan's "Official dining menu" link had no address | Fixed | - |
| 99 | End-to-end tests needed paid or outside services; accounts and AI plans were untested | Fixed | - |
| 100 | What R1 and R2 would change, measured before building them | Closed: the API is kept awake (option 1) and issue 25 is fixed; R1 not built | - |
| 101 | Full QA sweep of every control (2026-12-14): school list under the tab bar, double tap logged twice, focus hidden under bars, date and time fields without a focus ring, schedule menu ignored Escape | Fixed; `e2e/layering.spec.js` keeps it so | - |
| 102 | Signing out within 3 s of a save, with "Also remove my entries" ticked, deleted the entry before it reached the account; a sync running at sign-out was refused (the 401 behind the flaky account tests) | Fixed; three tests in `e2e/syncApp.spec.js` | - |
| 103 | Final review (2026-12-17): failed profile saves reported as saved; other tabs' saves overwritten; barcode camera left on; Pacific default meal for guests elsewhere; undo toasts claiming success; AI choices shown with AI off; guest plan wording on Privacy; heading order; server error logging, retries and sync races; custom target limits; DRI values; one "CI result" check | Fixed; PRs of 2026-12-17 | - |
| 104 | Full audit with animations on (2026-12-21): the school list opened under the next card (an entrance animation that never let go of its layer; the tests run with reduced motion, so they missed it); the phone tab bar's blur was cut off by a view-transition name; closed halls looked like missing menus; Boston University failed between terms; dropdown arrows missing on Profile and Schedule; Clear had no undo; parse5 could crash on broken characters | Fixed; `e2e/layering.spec.js` now also runs with motion on | - |
| 105 | Scripps and Vassar changed `robots.txt` to disallow everything after the check of 2026-12-11 | Fixed (2026-12-22): both removed; the server now checks every site's `robots.txt` daily and stops by itself | - |

## Issues, most important first

Fixed issues keep their row in the status index above; their full write-ups were removed on 2026-12-11 to keep this file short (the full text is in git history, for example at tag `v2026.12.11.2`).

## Round 3: findings from new kinds of testing (local API + local client, headless Chrome over CDP)

### 49. Signed-in flow results (mocked session) [positive findings, keep these working]

- Profile form validates (age, height 120-230 cm, weight required), saves per account (`cnp.profile.v1.user.<id>`), and dashboard targets update immediately (20-year-old male, 175 cm, 70 kg, moderately active gave 2,633 kcal).
- Schedule form validates end-before-start and 100-character names, saves with a confirmation message ("CS101 added and saved.").
- Log Food: servings of `0`, `-1`, `1e9`, `0.0001`, `99999` and empty were **rejected without writing** to storage; `1.5` and `0.25` saved; dashboard totals matched (2 servings of banana = 244.44 kcal).
  A meal must be picked first: the error "Choose a meal" blocks everything else.
- Not conclusive: a deliberately full `localStorage` did not reproduce a failed save in the test (the write still succeeded), so the quota warning path in `FoodLogProvider` remains untested.

## Human factors: how a real student uses this, and what that implies (psychology-informed)

### Who uses it, and when

| Persona | Situation | What they want in under 10 seconds | Biggest risk if the app gets it wrong |
| --- | --- | --- | --- |
| First-year student, Sunday night | Lining up for dinner, phone in one hand, hungry | "What should I eat here that is decent?" | Slow page / blocked loading screen (issue 24), long menu list (56), gives up |
| Athlete or gym-goer | Wants protein and calories hit | Remaining protein today and the best matching foods | Targets feel generic; needs a one-tap log |
| Vegan / allergy student | Safety first | Foods that are definitely safe | One wrong "safe" claim is a health risk (issue 38); trust loss |
| Busy commuter / on-campus worker | Eats between classes | Meal that fits a 20-minute window | Planner ignores their free time (schedule data is hidden labour) |
| Student with disordered-eating history | Vulnerable to numbers and streaks | A tool that does not push restriction | Calorie counters, red "over" states, streak guilt can do real harm |
| Casual, curious visitor (guest) | Opens link from a friend | See value before signing up | Empty zero-filled dashboard, forced profile first |

### The moments that decide whether people come back

1. **First 30 seconds (activation).** Today a guest lands on an all-zero dashboard and a profile prompt: nothing to _do_, nothing rewarding. People judge quickly and leave when the next step is unclear (Hick's law: many choices; Zeigarnik effect: unfinished tasks stick only if progress is visible).
   Recommend: first screen = "Pick your school" (one tap) then "Here is what is good to eat at your dining hall right now" (instant value, no profile needed), then an optional "personalize in 20 seconds" card.
2. **First log (the habit seed).** Fastest path today, measured from the flows: Dashboard + button -> Log Food (meal preselected) -> type search -> tap result -> adjust serving -> Add = about 5 taps plus typing, or from dining ~6 taps plus choosing a meal.
   Target: **2 taps** for recent/frequent foods ("Log again" exists near the top of Log Food but still goes through a review step) and 3 taps from a dining card. Every extra tap loses a measurable share of users (friction compounds).
3. **Day 2-7 (retention).** The reason to return must be present at the right _moment_, not a generic reminder: dining hall opens in 30 minutes, "your usual lunch is on the menu", "you are 30 g short of protein, here are 3 options".
4. **The slump (week 3+).** Logging is boring. Keep value without effort: planning suggestions that work without logging, weekly summary, and forgiving logic (missed days never punished).

### Behavioural-design principles to apply (each maps to tasks in the plan)

- **Defaults beat settings.** Preselect meal by time of day, last-used school, a sensible serving, and show an estimate immediately. Most people never change defaults (issue 50, 55).
- **Reduce choice at the decision point.** On the dining page show 3 to 5 "recommended for you" items first, with the full menu one tap away (Hick's law; paradox of choice). The weekly planner should present one suggested plate with "Swap" rather than a menu of options.
- **Implementation intentions.** Let users attach the log to an existing routine ("After lunch at 1 pm remind me") instead of a vague daily reminder. Offer reminders only with consent and a clear way to snooze or stop.
- **Make progress visible but never punitive.** Use "left today" and soft ranges (for example "on track" band) instead of red when over; avoid streak loss messaging. Celebrate a _return_ ("welcome back") more than a streak.
- **Peak-end and delight.** The end of a logging action should feel good: a calm check animation and a one-line useful feedback ("+22 g protein, nice") rather than a plain text banner.
- **Loss of trust is expensive.** Show data freshness and source ("menu checked 3 min ago", "from the campus site"), explain estimates, and never claim a food is safe unless the label proves it (positive-label rule already exists, issue 38).
- **Fitts's law.** Primary actions should be large, thumb-reachable and near the bottom on phones: sticky "Add to log" bar, 44 px targets (issue 42), no tiny "+" icons.
- **Progressive disclosure.** The profile form (about 15 controls plus 12 restrictions) is a wall. Ask the minimum first (goal + height/weight/age), then offer "refine" cards later (activity, diet, restrictions), showing a live preview of the resulting targets so each answer feels worthwhile (endowed progress).
- **Social and campus context (optional, later).** "Popular at your hall today", friends' shared plates, club challenges; anything social must be opt-in and privacy-safe.
- **Microcopy tone.** Warm, non-judgmental, plain language ("Dining halls are closed, here is tomorrow" not "No remaining meals can be planned..."). Avoid the words "good/bad/cheat/clean".

### Ethical guardrails (non-negotiable for a nutrition product aimed at students)

- **Do not optimise for engagement at the expense of wellbeing.** No guilt notifications, no "you failed" states, no leaderboards on weight or intake, no gamified calorie deficits.
- **Offer a "gentle mode"**: hide calorie numbers and focus on balanced plates, protein, fruit/veg, hydration. Let users choose "show numbers / show only food groups". Provide this at onboarding and in Profile.
- **Safety nets**: enforced calorie floors (exist), no extreme goals, minors protected (issue 57), no "target weight" fixation, and a visible "If food or weight worries you, talk to campus health services or a professional" link plus campus counselling/eating-disorder resources (for example NEDA helpline in the US, verify current details before shipping).
- **Honest uncertainty**: USDA/estimate labels and "unknown" markers must stay visible; never present precise-looking numbers as medical advice.
- **Data dignity**: health-adjacent data stays on device unless the user opts into sync; clear export/delete; no ads or selling data; AI features opt-in (issue 37).

### Friction audit by journey (as of 2026-12-06)

| Journey | Steps today | Friction found | Better |
| --- | --- | --- | --- |
| See what to eat now (guest) | open site -> wait on loading screen -> dashboard (zeros) -> Dining -> type school -> View dining -> scroll long list | blocked loading (24), empty dashboard, 3-step school pick (55), cookies first (56) | school cards, instant "good now" shelf |
| Log a usual food | Dashboard -> + Lunch -> Log page (Recent foods is near the top, good) -> Log again -> review -> Add | review step every time, even for an unchanged usual; "Choose a meal" must be picked first (issue 50) | Quick-log chips; 1-tap log with undo; remember meal |
| Set targets | Profile: ~15 controls, 4 radio groups, 12 checkboxes, 2 unit toggles | wall of fields; no preview | 3 questions first, live target preview |
| Plan tomorrow | Meal Plan -> Today empty at night -> This week -> scroll past 5 empty days | dead ends (51, 52) | auto-advance to tomorrow, rolling week |
| Add class schedule | Schedule form: name, type, day checkboxes, times, location | repetitive; mobile keyboard heavy | templates ("MWF 10:00 class"), tap-to-add on a grid, `.ics` import |
| Come back next day | Same as first visit; nothing remembers context | no "welcome back", no what-changed | resume card: today's menu changes, remaining protein |
| Sign up | Auth tabs -> name, email, password, confirm (4 fields) | Good: the 12-character rule and "a few memorable words work well" hint are shown up front. Problem: the page says "Your account works across devices" but data stays in the browser (confusing promise, and no benefit to signing up today) | Make the copy honest now; add real sync (Phase D) and then sell the benefit |

### Experiments and measures to add (privacy-friendly)

- Time to first value (landing to first menu visible) and to first log; taps per log; % who set a school, a profile, a first log in the first session; day-1/day-7 return; error and abandonment rate on the profile form.
- Run quick usability sessions with 5 students on phones ("think aloud") before and after Phase U/F; five users find most issues. Record results in this file.
- A/B-test only with consent and without personal data; keep everything aggregate.

## Security round 2: deeper vulnerability hunt (local probes + read-only live checks)

### 65. `trust proxy` pitfalls to avoid when fixing issue 4 [design warning]

- Do **not** use `app.set('trust proxy', true)`: then `X-Forwarded-For` is fully attacker-controlled and every limiter can be bypassed by rotating the header. Use the exact hop count (Render's proxy; Netlify's proxy adds another hop for `/api/*`), then add a test sending spoofed `X-Forwarded-For` values and asserting the limiter key does not change. Right now (trust proxy off) spoofing does not bypass anything, but everyone shares one bucket.

## Beyond security and UX: what a good nutrition website also needs (round 5, new kinds of testing)

### 90. Resilience and quality checks that PASSED (keep them passing)

- 15 corrupted-storage cases (invalid JSON, `null`, arrays instead of objects, wrong types, `nutrients: null`, a 3 MB value, `school=__proto__`, garbage plan/theme values) on 6 pages: **no blank screens, no uncaught exceptions, and no "NaN/undefined/null" text**.
- Three rapid clicks on "Add to food log" produced exactly **one** entry. Odd URLs (`/log?meal=<script>`, `/dining?school=__proto__`, `//evil.com`, `/login?next=https://evil.com`, `/%00`) caused no errors and **no open redirect**.
- Web Vitals locally (cached): LCP 56 to 200 ms, CLS 0.000, one 67 ms long task at 4x CPU slowdown. Structure: one `h1` per page, header/nav/main/footer landmarks, nav labelled "Main", `aria-current` set, no duplicate ids or broken label links.
- Dark theme contrast fully passes; reduced-motion emulation leaves no running animations; double-submit and scrapers' link checks (issue 73) hold.

## Round 6: found while implementing the plan (implementation agent, 2026-12-06)

### 96. Testing notes for the next agent

- Playwright's request interception in WebKit swallows XHR timeouts (a real hanging server times out normally), so the "request never answers" e2e test is skipped on WebKit only.
- On this Windows machine the Bash tool expands backslash-u and backslash-n escapes inside heredocs and inline Python, which silently writes invisible characters or real newlines into source files. Use the file editor for code that needs escapes, or build characters with `String.fromCodePoint`.
- Time zones: CI runs in UTC and again with `TZ=Pacific/Auckland`. On Windows, Node honours only `TZ=UTC` (IANA names are ignored), so run `TZ=UTC npm test` before pushing anything date-related. A Q12 test passed locally (Pacific) and failed in CI for this reason; tests should pass a zone explicitly unless they are testing the default.
- Firefox (Playwright, Windows): typing into a field after an axe scan crashes the test page ("Page crashed") on any page, including untouched ones like `/profile`. Run axe at the end of a test, or in its own test.
- Git Bash rewrites arguments that start with `/` (for example `P=/dining`) into Windows paths; prefix the command with `MSYS_NO_PATHCONV=1`.
- **The test server uses the real date.** `page.clock` only moves the browser. Menu data for the real day can change what a page shows: on 2026-12-07 the "Earlier this week" test started failing in every engine because `.planner-week__earlier summary` also matched a new "Plan notes" summary inside the saved plan. Scope locators to the element itself (`:scope > summary`) rather than anything inside it.
- **CI Firefox/WebKit job runs in Playwright's image** (`mcr.microsoft.com/playwright:v<version>-noble`, pinned by digest, `--user 1001`). On 2026-12-07 `playwright install --with-deps` spent the whole 15-minute budget downloading Ubuntu packages from a slow mirror and the job was cancelled before any test ran. When Dependabot bumps `@playwright/test`, `client/src/deployConfig.test.js` fails until the image tag and digest in `ci.yml` are updated (get the digest with a `HEAD` request to `https://mcr.microsoft.com/v2/playwright/manifests/<tag>` and read `Docker-Content-Digest`).
- **The e2e API is a full local stack** (issue 99): throwaway MongoDB, AI stand-in, offline school sites, one client address per test. The first run downloads about 780 MB once (MongoDB) into `.cache/`. Killing the Playwright run also stops `mongod`. To see which school pages were served, set `E2E_LOG_SCHOOL_PAGES=1`; refused outside requests are always logged.
- **Plans must be for today or later on the server's clock.** For a full day of meals, set the browser to 7 AM _tomorrow_ (`campusInstant(addDays(campusToday(), 1), '07:00')`): the server accepts the date and no meal window has passed, whatever time the tests run.
- **WebKit on Windows reports every cookie as `SameSite=None`** in `context.cookies()`. Check cookie flags on the `Set-Cookie` response header instead.
- **Firefox reports a font download cancelled by a reload** as a console error (`downloadable font: download failed … status=2152398850`, NS_BINDING_ABORTED), about 1 run in 11. The `errors` fixture ignores exactly that message.
- **Firefox crashes during axe scans of the sign-in and sign-up forms** ("Page crashed"), even in a fresh test, so those two axe tests skip Firefox; Chrome and WebKit run them.
- **Intermittent Chrome e2e failure (2026-12-07):** twice, the first full Chrome run of the session after `npm ci` or a build had 1-2 `toBeVisible` failures; they did not come back in 600+ later Chrome runs (including rebuild-then-run) and CI passed. The test names were lost because the output was filtered. Next time run with `--reporter=list` and keep `test-results/` (a later Firefox/WebKit run deletes it) to find the test. CI retries once (`retries: 1`), which would hide a flake as "flaky" in the log; the last 8 CI runs had none.

## Feature ideas (reference, 2026-12-06; many have shipped, the rest are optional)

Based on the README feature list, the pages I rendered, and the code. Grouped by theme, with a rough priority:
**P1** = biggest value or removes a real pain point, **P2** = solid improvement, **P3** = nice to have. "Where" points at the
likely files. Every item should come with tests where logic is involved (the repo already has good unit-test habits).

### A. Foundation (do these first, other features depend on them)

- **P1 Cloud-sync profile, schedule, food log, saved plans.** Today all of it lives in browser `localStorage`
  (`cnp.profile`, `cnp.schedule.v1`, `cnp.foodLog.v1`, saved plans), so signing in on a phone shows an empty app and
  clearing browser data deletes a student's history. The README already lists this as "the next step". Where: new Mongoose
  models + `/api/profile|schedule|logs` routes behind the existing cookie auth; client data modules in `client/src/data/`
  (`foodLog.js`, `schedule.js`, `profile.js`) get a sync layer with offline-first writes. Include a one-time "import my
  guest data into this account" prompt (guest data is currently kept separately) and last-write-wins or per-entry merge.
- **P1 Make the first-run experience guided.** A new visitor lands on an all-zero dashboard with an error popover (issue 20).
  Add a 3-step onboarding checklist card: 1 pick school, 2 set profile (goal), 3 log first meal; show progress, hide when done.
  Where: `Dashboard.jsx` (reuse the "Your personal metrics" setup prompt).
- **P1 Friendlier loading/cold-start states** (ties to issue 6). Show a skeleton and "Waking up the server, this can take
  up to a minute" with an automatic retry instead of an error. Where: `AuthProvider.jsx`, `api.js` (retry with backoff), dining/plan hooks.
- **P2 Installable PWA + offline.** There is no web manifest or service worker (`client/public` only has `_redirects` and
  `favicon.svg`). Add `manifest.webmanifest`, icons, and a service worker caching the shell and last-viewed menu/plan, so it
  can be added to a phone home screen and opens in a dining hall with weak Wi-Fi.

### B. Logging food faster (the daily-use loop)

- **Done: one-tap logging with Undo** on dining cards (#52), recent foods, and planned meals ("Log as planned", #55).
  Still open, if students ask: "Mark as skipped" on a planned meal.
- **P2 Quick servings stepper** (-/+ buttons and presets 1/2, 1, 1 1/2, 2) in place of typing numbers; large tap targets on mobile.
- **P2 Copy yesterday / copy a meal** ("Repeat breakfast from yesterday"), and **saved meals/favorites** ("My usual oatmeal")
  as a one-tap bundle. Recent foods (max 6) could grow to a searchable history with a star toggle.
- **P2 Barcode scan / photo-assisted logging** for packaged foods (Open Food Facts API is free; camera via `BarcodeDetector` or a
  small library). Dining-hall food is covered by menus, but snacks from the store are not.
- **P3 Water and supplement tracking** buttons (+250 ml), shown on the dashboard.
- **P3 Search quality:** debounce, highlight matches, recent searches, voice input; show "no results, add it manually" as a button.

### C. Dashboard clarity

- **P1 Make the cards actionable.** Each macro card (Calories/Protein/Carbs/Fat) should be a button leading to a detail view
  with "what to eat next to hit this" suggestions from today's open meals. Show "left today" (remaining) rather than only
  "0% of target", with a clear ring/bar and color states (under, on track, over).
- **P1 Date navigation:** previous/next day arrows and a date picker on Dashboard and Log Food (log date exists only on the log
  form). Let users review and edit any past day from the dashboard, plus a "Today" jump button.
- **P2 Weekly and monthly trends:** simple charts (calories vs. goal, protein streak, weight over time). Needs the cloud sync
  above; use a small chart lib or hand-rolled SVG. Add an optional weight check-in on the profile with a trend line.
- **P2 Streaks and gentle goals** ("logged 5 days in a row"), reminders to log (Web Push/email, opt-in).
- **P2 Micronutrient view that explains itself:** which foods to add for low nutrients ("low on iron: spinach, beans in the
  Marketplace today"), tying nutrient gaps to the campus menu. Where: `MicronutrientSection.jsx` + dining data.
- **P3 Daily summary "wrap-up" card** at night: what went well, one suggestion for tomorrow.

### D. Campus dining discovery

- **P1 More schools and an easy way to request one.** Only 5 schools (`server/src/data/diningSchools.js`). Add a "Request my
  school" button that stores the request (small `/api/requests` endpoint) so demand guides which parser to write next.
  Longer term: a generic parser interface and tests per school (see issues 7 and 18 for scraper health).
- **P1 Filters as visible chips, not hidden selects:** meal period tabs (Breakfast/Lunch/Dinner/Late night), diet chips
  (Vegan, Vegetarian, Gluten-free, Halal, Nut-free), allergen exclusions from the profile applied by default with a clear
  "hiding 12 foods that conflict with your profile" toggle. Where: `CampusDining.jsx`, `useDiningMenu.js`, profile restrictions.
- **P1 "Open now / closes in 40 min" badges** on dining halls using the published service windows the planner already reads.
- **P2 Sort and highlight:** sort by protein, calories, or "best for my remaining macros"; show a macro fit score per item.
- **P2 Favorite stations/foods** and "your favorite is on the menu today" alerts; compare two dishes side by side.
- **P2 Menu freshness:** show "updated 3 min ago" and a Refresh button; clearly label stale menus (the API already returns `stale`).
- **P3 Crowd/wait-time hints and ratings**, only if there is a data source or user-submitted input (needs moderation).

### E. Meal planning

- **P1 Make every plan control a visible button:** per-meal **Swap**, **Lock/Keep**, **Remove**, **Add food**, and a day-level
  **Regenerate** with a "why this meal" line (protein goal, free time, dining hall hours). Keep/swap exist but are partly hidden
  in the review flow (`NutritionPlanner.jsx`, `WeeklyMealPlan.jsx`).
- **P1 Explain empty states with a fix button.** The page currently says "Complete your nutrition profile and check your
  schedule" as plain links. Use primary buttons ("Set up profile", "Add class schedule") that deep-link to the right form.
- **P2 Plan constraints UI:** budget of meal swipes/dining dollars, max prep/wait time, cuisine preferences, "no repeats this week".
- **P2 Shopping/grocery list** for off-campus meals or dorm cooking, and a "meal prep" mode with scaled recipes.
- **P2 Share/export:** print or share the week as an image/PDF, add meals to the calendar (.ics export of the schedule + plan).
- **P3 AI chat helper** ("what's a high-protein lunch near my 12:30 class?"), reusing the Claude planner with strict limits
  (see issues 11 and 12 for auth header and cost caps first).

### F. Schedule

- **P1 Visual week grid** (time-of-day columns with event blocks, drag to create/resize) alongside the list agenda; tap an empty
  slot to add an event. On mobile, a day-swipe view.
- **P2 Import** a class schedule from an `.ics` file or pasted text; duplicate event / copy to other weekdays; color by type.
- **P2 One-off dates and exceptions** (not only recurring weekdays), term start/end dates, and "no class this Friday".
- **P3 Travel time between locations** feeding the planner's free-window logic.

### G. Profile and goals

- **P1 Show how targets are computed with an "Edit target" override** (custom calories/macros button, reset to recommended),
  and a plain-language goal picker (Lose / Maintain / Gain with a rate slider) with a safety floor and disclaimer.
- **P2 Allergies as first-class data** (separate from preferences), shown as warning chips on dining items and plans.
- **P2 Units toggle (metric/imperial) saved globally;** form shows both live conversions; inline validation messages next to fields.
- **P3 Health disclaimer and links** (not medical advice) and an option to export or delete all personal data.

### H. Accounts and trust

- **P1 Password reset and email verification** (currently none; a forgotten password locks the account). Needs an email provider.
- **P2 Account settings page:** change email/password, sign out of all devices, delete account and data, download my data (JSON/CSV).
- **P2 Sliding or "remember me" sessions** (see issue 9) and a clear "your session expired, sign in again" message instead of silent logout.
- **P3 Social/sign-in options** (Google/Apple "Sign in with") for students, and optional school-email verification.

### I. Interaction and visual polish (intuitiveness)

- **P1 Use real buttons for primary actions.** Several actions are text links ("Complete profile ->", "Log food ->", "Your
  targets ->") or hidden until hover. Give each main action a visible filled/outlined button with an icon and at least 44x44 px
  hit area (the desktop nav icons have no visible labels until hover; add always-visible labels or an expandable sidebar).
- **P1 Toasts and inline feedback** for save, undo, errors (replace blocking inline messages), with `aria-live` for screen readers.
  **Done for Log Food (U9, 2026-12-07), Schedule delete and Meal Plan logging (phase 15):** `components/ToastProvider.jsx` + `hooks/useToast.js`. Errors stay inline next to their fields on purpose (a toast would hide which field is wrong). Other screens can call `showToast({ message, actionLabel, onAction })`; good next candidates are "Log this meal" on the Meal Plan (it has no Undo yet) and Profile/Schedule saves.
- **P2 Empty states with a clear next step button** on every list (no foods logged, no events, no recent foods).
- **Dropped: keyboard shortcuts and a command palette.** Built 2026-12-10, removed 2026-12-13: the app is used on phones.
- **P2 Accessibility pass:** focus rings on all controls, color contrast check of muted text on dark theme, `prefers-reduced-motion`
  already handled in CSS, test with a screen reader, make charts readable via text alternatives.
- **P2 Fix mobile squish items 19 to 23** as part of this, and add Playwright screenshot tests at 320/375/768/1280 px so layout
  regressions are caught (the CDP script described under "UI test method" is a starting point).
- **P3 Celebrations and microcopy:** small confetti/checkmark when a daily goal is met; friendlier, consistent empty/error text.
- **P3 Localization-ready strings** and a first pass at Spanish if the audience warrants it.

### J. Engineering and operations that unlock features

- **P1 Fix CI first** (issues 1, 2), add `test:auth|planner|dining|schedule` to the workflow, and add a smoke test for the built client.
- **P2 Error and uptime monitoring** (Sentry or similar, Render health checks, a keep-alive ping) and structured server logs (issue 18).
- **P2 API versioning and input validation** (e.g. Zod) for the new sync endpoints; per-route rate limits (issue 13).
- **P3 Analytics (privacy-friendly)** to learn which pages and buttons students actually use before building the larger items.

## H11: automated usability round (2026-12-14)

The owner chose an automated round instead of student sessions.
`e2e/usability.spec.js` plays a first-time student at 390 x 844 doing the kit's
tasks (`docs/USABILITY_TEST.md`), finding everything by its visible label, with a
tap budget per task. It runs with the Chrome suite, so a path that breaks or grows
fails CI. A second test checks seven pages for text under 12 px and sideways
scrolling (none found).

| Task | Taps | Note |
|---|---|---|
| First look | 0 | "Get started" and "Show my dining hall" are on the first screen |
| Find your dining hall | 2 | choose the school, Show my dining hall |
| Log lunch | 1 | Log on a dining card (#52) |
| Fix a portion | 4 | Today, the food, servings, Save. **Was impossible from Today:** foods there were plain text; now each opens Log Food to edit it |
| Set your targets | 6 | Profile, four answers, Save |
| Get a meal plan | 1 | opening Plan makes one |
| Add a class | 6 | schedule button, name, day, start, end, Add |

For real students to judge (an automated run can't tell); no change is planned without that evidence:

- Done 2026-12-15: the phone header now shows "Campus Nutrition" beside the
  leaf whenever it fits (two short lines on narrow phones); only a signed-in
  student below about 360 px sees the leaf alone. `e2e/layering.spec.js` checks it.
- Today is long for a new guest (most of it zeros until something is logged).
- "Log to meal" on Log Food is chosen by the time of day and is easy to miss.

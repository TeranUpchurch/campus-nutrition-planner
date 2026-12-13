# AGENT_NOTES: findings, decisions and ideas

Numbered issues ("issue 56") and lettered feature groups ("group B") referenced by code
comments and `AGENT_PLAN.md`. Search for what you need; see `CLAUDE.md` for the rules.

- Live site: https://campus-nutrition.netlify.app/ (Netlify; `/api/*` is proxied to Render).
- Stack: npm workspaces (`client` Vite + React, `server` Express + Mongoose, `shared`), Node 24.

## Status index (generated 2026-12-07 from AGENT_PLAN)

Issue headings below keep the label they were found with. This table is the current status: an issue is **Fixed** when every plan task that lists it is done (✓ in AGENT_PLAN), **Partly fixed** when some are, and **Open** when none are. "Needs owner" means the remaining task waits for an owner decision (copy, policy, a service or a setting). Regenerate it when plan rows change.

Totals: 63 fixed (plus 98 and 99, found and fixed), 1 verified OK, 10 partly fixed, 18 open (all need the owner, or are features), 6 reference notes. What the owner needs to do is listed in AGENT_PLAN section 5b.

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
| 9 | Session lifetime (low) | Decided: keep fixed 7-day sessions (simpler, safer on shared computers; 2026-12-09) | - |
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
| 24 | Whole app is blocked behind the account check | Mostly fixed: `keep-awake.yml` (option 1 of issue 100) keeps the API awake, so the check answers in under a second; the gate stays (owner: R1/R2 not now) | - |
| 25 | A failed first account check makes signed-in data look gone | Parked (owner: R1/R2 not now) | R2 (open) |
| 26 | Extra background requests on every window focus | Fixed | R3 |
| 27 | Browser storage growth and multi-tab overwrites | Mostly fixed (D5 storage-full handling, export, sync); a tiny two-tab race is accepted | D1 (open), D3 (open), D5 (open) |
| 28 | Stored profile is not re-validated when read | Fixed (D5: profile normalized on read) | D5 (open) |
| 29 | Very large page components | Fixed | U11 |
| 30 | Client has almost no component or end-to-end tests | Fixed | U10 |
| 31 | Missing browser security headers on the live site | Partly fixed (needs owner) | S11 (open), S2, S3 |
| 32 | Account enumeration and weak password rules | Partly fixed (S8 meter and common-password list); sign-up enumeration waits on S14 email | S14 (open), S8 (open) |
| 33 | Login throttling is per IP only, and can lock out everyone | Fixed | S1, S15, S4 |
| 34 | Session management gaps | Fixed (S7); a session list and `__Host-` cookie prefix are not planned | S7 (open) |
| 35 | CSRF defence is good but depends on a custom header; plan routes unprotected by the same pattern? | Fixed | S3 |
| 36 | API caching headers | Fixed (every API router sets Cache-Control) | - |
| 37 | AI planner safety and abuse controls | Fixed (S9 notice; no name, email, age or weight sent; output validated); limits reset on restart, accepted | S9 (open) |
| 38 | Allergen and diet handling is conservative, but needs clear disclaimers | Fixed (dining sidebar note, plus notes at the label filter and profile restrictions, 2026-12-09) | - |
| 39 | Third-party and supply-chain exposure | Partly fixed (needs owner) | C2, S10, S2, S20 (part) |
| 40 | Every signed-out page load logs a red 401 console error | Fixed | S5 |
| 41 | Every route has the same browser tab title; no focus/announcement on navigation | Fixed | U4 |
| 42 | Touch targets below recommended size | Fixed | U5 |
| 43 | Very small text | Fixed | Q4, U6 |
| 44 | Theme selector has no visible keyboard focus ring | Fixed | U3 |
| 45 | Keyboard path is long on every page | Fixed | U3 |
| 46 | Offline and slow-network behaviour | Parked (owner: offline/PWA not now) | - |
| 47 | Plan generation fires automatically and shares the IP limiter | Fixed | R6, S1 |
| 48 | API robustness results (local fuzzing) | Fixed | C5, S6 |
| 49 | Signed-in flow results (mocked session) | Reference (keep these passing) | - |
| 50 | Smaller UX papercuts seen while testing | Fixed | H6, U8 |
| 51 | "Today" can be an empty dead end late in the day | Fixed | H4 |
| 52 | Weekly view is calendar-week based, so late-week users see mostly empty days | Fixed | H4 |
| 53 | Internal/ops wording shown to end users | Fixed | H4 |
| 54 | Theme selector takes its own row on phones | Fixed | H9 |
| 55 | Choosing a school is three steps and relies on typing | Fixed | H2 |
| 56 | Dining list starts with desserts and has no "for you" ordering | Partly fixed (needs owner) | H3 (part) |
| 57 | Age and sex model gaps | Fixed (H8: no Lose weight under 18; Prefer not to say) | H8 (open) |
| 58 | Sign-up promise vs reality | Fixed (H1 copy; follows the sync switch since 2026-12-09) | H1 (open) |
| 59 | Dependencies: `npm audit` reports 17 advisories (3 critical, 9 high, 5 moderate); all have fixes | Fixed | S12 |
| 60 | Account pre-hijacking and fake-account risk (no email verification) | Partly fixed (needs owner) | S13, S14 (open) |
| 61 | Name field accepts control characters, bidi overrides and raw HTML | Fixed | S13 |
| 62 | Sessions are unbounded | Fixed (S7: 10 sessions per account) | - |
| 63 | Password hashing is correct but CPU/memory heavy | Fixed | S15 |
| 64 | Unauthenticated callers can force upstream scraping (cache thrash) | Fixed | S16 |
| 65 | `trust proxy` pitfalls to avoid when fixing issue 4 | Reference (design warning) | - |
| 66 | Cookie parsing uses the first `cnp_session` it sees | Fixed | - |
| 67 | SPA fallback returns 200 HTML for every path | Partly fixed (needs owner: security.txt contact) | Q10 (part), S18 (part) |
| 68 | The Render origin is publicly reachable and bypasses Netlify | Accepted: headers, rate limits and CORS live in Express; a secret proxy header is skipped (a shared secret on two hosts to maintain) | S19 (open) |
| 69 | Repository and deploy pipeline hygiene | Partly fixed (needs owner) | S20 (part) |
| 70 | Shared and public computers keep the previous user's data | Fixed (S17 sign-out dialog) | S17 (open) |
| 71 | Missing security logging, alerting and an incident path | Partly fixed (needs owner) | Q14 (part), S21 |
| 72 | AI prompt-injection surface | Fixed | S22 |
| 73 | Security checks that PASSED (keep them passing; turn the probes into tests) | Fixed | S23 |
| 74 | A malformed or empty API response white-screens the whole app | Fixed | Q1 |
| 75 | Failure messages are missing, misleading or developer-facing | Fixed | Q2 |
| 76 | Light theme fails WCAG AA text contrast | Fixed | Q3 |
| 77 | The browser/OS "text size" setting is mostly ignored | Fixed | Q4 |
| 78 | Form error accessibility gaps | Fixed | Q5 |
| 79 | No print stylesheet | Fixed | Q6 |
| 80 | No forced-colors / high-contrast support | Fixed | Q7 |
| 81 | No legal pages, licence or attributions | Partly: About and attributions (H8), Privacy draft (owner); Terms and a LICENSE need the owner | Q8 (open) |
| 82 | Permission and branding risk for scraped dining data | Partly fixed (needs owner) | Q9 (part) |
| 83 | SEO and link previews: nothing is set | Partly fixed (needs owner) | Q10 (part) |
| 84 | Browser support is undefined, and some features will fail on older devices | Fixed | Q11 |
| 85 | Date/time zone behaviour (tested in 4 zones) | Fixed | Q12 |
| 86 | UC Davis returns only 2 menu dates | Fixed | Q13 |
| 87 | Operations basics are undocumented or missing | Partly fixed (needs owner) | Q14 (part) |
| 88 | No in-product help, feedback or "how this works" | Partly: About and Help (H8); a feedback/report button waits on an inbox the owner owns | Q15 (open), Q8 (open) |
| 89 | Internationalisation and units | Fixed | Q16 (part) |
| 90 | Resilience and quality checks that PASSED (keep them passing) | Reference (keep these passing) | - |
| 91 | Writes are refused from any origin except CLIENT_ORIGIN, including `vite preview` and deploy previews | Accepted: previews and `vite preview` cannot write to the production API (safer with a public repo, where fork PRs get previews) | - |
| 92 | Nutrient rows used invalid description-list markup | Fixed | - |
| 93 | Campus Dining always opened on the first meal | Fixed | - |
| 94 | R1 (show the app before the account check) must ship together with R2 | Reference (R1 and R2 ship together) | - |
| 95 | Profile radio buttons were invisible in Safari | Fixed | - |
| 96 | Testing notes for the next agent | Reference | - |
| 97 | The favicon is still the Vite starter logo | Proposed: the app's leaf logo (`agent/q10-prerender-favicon`); owner to approve | - |
| 98 | Meal Plan's "Official dining menu" link had no address | Fixed | - |
| 99 | End-to-end tests needed paid or outside services; accounts and AI plans were untested | Fixed | - |
| 100 | What R1 and R2 would change, measured before building them | Reference; option 1 (keep the API awake) done 2026-12-13 | - |

## Issues, most important first

Fixed issues keep their row in the status index above; their full write-ups were removed on 2026-12-11 to keep this file short (the full text is in git history, for example at tag `v2026.12.11.2`).

### 9. Session lifetime (low) [code review]

- Sessions are fixed at 7 days (`SESSION_MAX_AGE`), no sliding renewal. Users are signed out 7 days after login
  regardless of activity. May or may not be intended.

### 24. Whole app is blocked behind the account check [confirmed from code, important for UX]

- `client/src/App.jsx:~47-55`: while `loading` is true the app renders only "Opening your planner..." and **nothing else**,
  including public pages (dining, meal plan for guests). `loading` stays true until `GET /auth/me` finishes (success, 401, or the
  10 s axios timeout). With Render cold starts (issue 6) a first visit can show a blank loading screen for 10+ seconds.
- Fix: render the shell and public pages immediately, treat the user as "unknown" until the check ends, and show a small
  "checking account..." chip. Only gate account-only actions. Also retry the check once automatically on a timeout.

### 25. A failed first account check makes signed-in data look gone [confirmed from code, suspected in practice]

- If the first `/auth/me` fails with a non-401 error (cold start, offline), `user` stays `null` (`AuthProvider.jsx:30-38`).
  `App.jsx:67` keys `FoodLogProvider` by `user?.id || 'guest'`, and profile/schedule/plans use `accountStorageKey(...)`, so the app
  switches to the **guest** buckets: a signed-in student sees an empty food log, profile and schedule, and anything they add is
  saved into the guest bucket, not their account. When the next successful check runs the key changes again and the data "comes back".
- Fix: keep the last known user (cache `{id,email}` in `sessionStorage`/`localStorage` as a hint) while the check is unresolved,
  or block saves and show a banner until the session state is known. Add a test for "auth check fails then succeeds".

### 27. Browser storage growth and multi-tab overwrites [code review, suspected]

- Food log entries, saved plans and snapshots all go to `localStorage` (about 5 MB limit per origin). Each food entry carries a
  full nutrition snapshot and plans store menus, so heavy users can hit the quota; the code does surface write failures
  (`FoodLogProvider.persist`), but there is **no pruning, archive or export**. Fix: cap/trim old saved plans, compress or move to
  IndexedDB, or move to the server sync described in the features section (A).
- `FoodLogProvider` does read-modify-write from React state (`entries`), refreshed only on the `storage` event. Two tabs saving
  at nearly the same time can overwrite each other (last write wins) and drop an entry. Fix: re-read `localStorage` inside
  `persist` before merging, or use a `BroadcastChannel`/versioned writes.

## Security review (read-only; nothing exploited, no attacks run against the live site)

### 31. Missing browser security headers on the live site [confirmed with HEAD/GET requests]

- `https://campus-nutrition.netlify.app/` returns only `Strict-Transport-Security`. **Absent:** `Content-Security-Policy`,
  `X-Content-Type-Options: nosniff`, clickjacking protection (`frame-ancestors` / `X-Frame-Options`), `Referrer-Policy`,
  `Permissions-Policy`. API responses (through the Netlify proxy) also lack them; the Express app uses no `helmet`
  (`server/package.json` has no helmet).
- Fix, client: add `client/public/_headers` (Netlify) with `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Frame-Options: DENY` and a CSP. A strict CSP needs care:
  `client/index.html` has an **inline theme script** (needs a hash or move it to a file) and loads CSS from **Fontshare**
  (`api.fontshare.com`, `cdn.fontshare.com`: allow in `style-src`/`font-src` or, better, self-host General Sans, which also removes a third-party
  dependency and a privacy leak of visitors' IPs). Start with `Content-Security-Policy-Report-Only`.
- Fix, server: `app.use(helmet())` (JSON API CSP can be `default-src 'none'`).

### 32. Account enumeration and weak password rules [confirmed from code, low-medium]

- `POST /api/auth/signup` answers **409 "An account with this email already exists"** (`authRoutes.js:~97`), so anyone can test whether an email is
  registered. Login itself is generic (good) and uses a dummy hash to keep timing equal (good). Fix: respond identically ("check your email") once email
  verification exists (notes feature group H), or accept the small leak knowingly.
- Passwords: 12 to 128 characters (good) but no breached-password check. Suggest the HaveIBeenPwned k-anonymity range API (no full hash leaves the server) or a
  small bundled common-password list, plus a strength meter and "show password" (already present) in the UI.

### 39. Third-party and supply-chain exposure [low]

- Runtime third parties: Fontshare CSS/fonts (above), Anthropic API, school dining sites (scraped). Dependencies are current-major versions; no `npm audit` or Dependabot in CI.
  Add Dependabot/Renovate, `npm audit --omit=dev` in CI, and pin GitHub Actions by SHA. Keep the lockfile committed (it is).
- Scraping school sites: check each site's terms/robots, keep the 10 s timeout and 4 MB cap (present), identify the bot in `User-Agent` with a contact URL (present as `CampusNutritionPlanner/1.0`, add a URL).

## Round 3: findings from new kinds of testing (local API + local client, headless Chrome over CDP)

### 46. Offline and slow-network behaviour [confirmed]

- Content-visible time on a throttled 375 px profile (this machine, local server): fast 0.29 s; slow 4G + 4x CPU **1.7 s**; slow 3G + 6x CPU **4.7 s**. Transfer is only about 153 KB in 5-6 requests (good), but
  the loading gate (issue 24) and external Fontshare CSS delay first paint. **Offline reload shows the browser's own error page** because there is no service worker (see feature A: PWA).
  Even a basic cached shell + "You are offline, showing your last saved data" would be a big upgrade, since logs/profile are local anyway.

### 49. Signed-in flow results (mocked session) [positive findings, keep these working]

- Profile form validates (age, height 120-230 cm, weight required), saves per account (`cnp.profile.v1.user.<id>`), and dashboard targets update immediately (20-year-old male, 175 cm, 70 kg, moderately active gave 2,633 kcal).
- Schedule form validates end-before-start and 100-character names, saves with a confirmation message ("CS101 added and saved.").
- Log Food: servings of `0`, `-1`, `1e9`, `0.0001`, `99999` and empty were **rejected without writing** to storage; `1.5` and `0.25` saved; dashboard totals matched (2 servings of banana = 244.44 kcal).
  A meal must be picked first: the error "Choose a meal" blocks everything else.
- Not conclusive: a deliberately full `localStorage` did not reproduce a failed save in the test (the write still succeeded), so the quota warning path in `FoodLogProvider` remains untested.

### 56. Dining list starts with desserts and has no "for you" ordering [partly fixed 2026-12-07, H3 part]

- Pacific's brunch list began with m&m's/chocolate chip/snickerdoodle cookies (station order) and every item shows a full nutrition block inline, so the page is very long (140 KB of JSON, hundreds of cards).
  Fix: meal-period tabs, collapsed stations, a "Best for your goals today" and "High protein" shelf, compact cards with calories + protein and an expandable "Nutrition & ingredients" (the label exists), and a sticky filter bar.
- **Update (H3 part):** meal periods are one-tap buttons; with more than 3 stations each collapses to "Station · N items" (open while searching or filtering by label, so results are never hidden); cards are compact (Log beside the name, four macros in one row, serving next to the labels; 388 -> 270 px at 375 px). A test menu with 6 stations of 4 items is 2,424 px tall collapsed. Still open, waiting for owner approval because they steer choices: a "Recommended for you" / high-protein shelf and ordering dessert stations last.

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

### Friction audit by journey (current state)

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

### 60. Account pre-hijacking and fake-account risk (no email verification) [confirmed by probe]

- Anyone can sign up with **someone else's email** and their own password (no verification). The real owner then gets "An account with this email already exists", and there is **no password reset**, so they are locked out of that email.
  Plus-aliases (`alex+1@...`), unlimited and unconfirmed addresses, and Unicode look-alike domains/locals (`аlex@` with a Cyrillic "а") are all accepted, so one person can create unlimited accounts and impersonate lookalikes.
- Fix: email verification before the account becomes active (and before any email-based reset), NFKC-normalize and reject mixed-script/homoglyph emails, optionally strip `+tag` for uniqueness (keep original for delivery), per-IP/ per-domain signup throttle, and delete unverified accounts after 7 days.

### 65. `trust proxy` pitfalls to avoid when fixing issue 4 [design warning]

- Do **not** use `app.set('trust proxy', true)`: then `X-Forwarded-For` is fully attacker-controlled and every limiter can be bypassed by rotating the header. Use the exact hop count (Render's proxy; Netlify's proxy adds another hop for `/api/*`), then add a test sending spoofed `X-Forwarded-For` values and asserting the limiter key does not change. Right now (trust proxy off) spoofing does not bypass anything, but everyone shares one bucket.

### 67. SPA fallback returns 200 HTML for every path [confirmed on live site]

- `/.env`, `/.git/config`, `/package.json`, `/robots.txt`, `/.well-known/security.txt`, `/_headers` and `/assets/*.js.map` all return **200 `text/html`** (the app shell, not real files; no source maps are shipped: bundle has no `sourceMappingURL`). It is not a leak, but scanners will report false positives, search engines see soft 404s, and a stale tab after a deploy requesting a removed hashed asset gets HTML instead of JS ("Unexpected token <").
- **Update 2026-12-07:** `/.env`, `/.git/*` and `/package.json` now get the real 404 page in `_redirects`, before the app fallback (tested in `client/src/deployConfig.test.js`, which also checks no 404 rule covers an app route). Unknown app routes now show "There is no page at this address" with a Dashboard link (it said "This screen is coming soon") and add `<meta name="robots" content="noindex">` while shown, so search engines drop them even though Netlify answers 200 (`client/src/pages/NotFound.jsx`, replaces `PlaceholderPage`). A real 404 status for unknown routes would need every route listed in `_redirects` and cannot be tested before deploy, so it was left out. Still open: `security.txt` needs a contact address from the owner.
- Fix: real `robots.txt` and `/.well-known/security.txt` (contact email, policy URL) in `client/public/`; in `_redirects` serve a real 404 for `/assets/*` and dotfiles (`/assets/* /404.html 404` before the catch-all), and return a 404 status page for unknown client routes (the `PlaceholderPage` "Not Found" renders with HTTP 200).

### 68. The Render origin is publicly reachable and bypasses Netlify [confirmed]

- **Update 2026-12-07:** the root now answers only `{ "message": "API is running." }` (no endpoint list; test in `server/tests/app.test.js`). The secret header is still the owner's call (AGENT_PLAN 5b).
- `https://campus-nutrition-app.onrender.com/` answers directly with a JSON index. Anything done only at Netlify (headers in `_headers`, redirects) does not protect direct API calls, so **security headers, rate limits and CORS must live in Express** (helmet, issue 31). CORS itself behaved correctly (below). Optional hardening: have the Netlify proxy add a secret header (`netlify.toml` redirect `headers`) that Express requires for non-GET requests, so that only the site (and not arbitrary scripts or bots) can use the write endpoints; rotate it like a secret. Trim the root JSON that lists endpoints.

### 69. Repository and deploy pipeline hygiene [confirmed via GitHub API; needs the user]

- Repo is **private on a free plan**: branch protection and secret scanning/push protection are unavailable (`403 Upgrade to GitHub Pro or make this repository public`). So `main` can be pushed to directly, force-pushed, and CI failures (issue 1) do not block anything. If Render/Netlify auto-deploy from `main`, a broken push goes straight to production.
- Fix options: make deploys wait for CI ("Auto-deploy: after CI checks pass" in Render; Netlify deploy only on passing checks), turn on 2FA for all collaborators, keep a local pre-push hook that runs lint/format/tests, consider GitHub Pro or a public repo for protections, add `CODEOWNERS`, and add `gitleaks` to CI.
- **Update 2026-12-07:** CI installs with `npm ci --ignore-scripts`. The lockfile has one package with an install script (`fsevents`, macOS-only and optional), and the workspaces have no `install`/`prepare` scripts, so nothing is lost; checked with a clean `npm ci --ignore-scripts` then lint, tests, build and Chrome e2e. Render's build command still runs plain `npm ci` (owner setting, AGENT_PLAN 5b).
- Workflow is least-privilege (`permissions: contents: read`, no `pull_request_target`) which is good. Actions are pinned by tag, not commit SHA; `npm ci` runs dependency lifecycle scripts (consider `npm ci --ignore-scripts` if nothing needs them, then test the build). There is no Dependabot (issue 39).

### 71. Missing security logging, alerting and an incident path [confirmed]

- Auth failures, 429s, validation rejections and CSRF 403s are not logged (only 500s, and `console.error` of the error name); no request IDs, no alert if login failures spike, no way to tell if the shared limiter is tripping. Add structured logs (request id, route, status, hashed client key; never passwords, emails or health data), a failure counter, and a one-page incident checklist (rotate `ANTHROPIC_API_KEY`, `MONGO_URI` password, invalidate sessions by dropping the Session collection). Publish `security.txt` (issue 67) and a disclosure contact.

## Beyond security and UX: what a good nutrition website also needs (round 5, new kinds of testing)

### 81. No legal pages, licence or attributions [confirmed: no such files or routes]

- Missing: Privacy Policy, Terms of Use, a storage/cookie notice, a health disclaimer page, a `LICENSE` file (code is "all rights reserved" by default, `package.json` has no `license`, and collaborators' rights are undefined), a contact/support address, and an attributions page.
- Needed because the site handles **health-adjacent data** and **accounts** (and possibly minors): what is stored where, retention, deletion, AI processing by Anthropic, and who to contact. Attributions to list: USDA FoodData Central FNDDS (CC0, credit is courteous), each school's dining site as data source, General Sans (Fontshare/ITF Free Font License), the Paperpillar Figma kit referenced in the README (check its licence allows a public product). Draft with a lawyer or university counsel; the agent should draft templates only and mark them "needs legal review".
- Consider age rules (under-13 COPPA, 13-15 in some jurisdictions; age field allows 14 to 100), CCPA/CPRA and GDPR if EU students use it, and state health-data privacy laws.

### 82. Permission and branding risk for scraped dining data [needs the user]

- Menus come from five school/dining sites by scraping HTML/JSON (Bon Appetit for Pacific, UT Austin feed, UC Davis, UCLA, Harvard). No agreements, no `robots.txt`/terms review is recorded. Risks: blocked IP, takedown, inaccurate allergen information attributed to the school, use of school names and (if added) logos.
- Actions: record each source's terms and robots rules in `docs/DATA_SOURCES.md`, ask each dining office for permission or an official feed, add "Not affiliated with or endorsed by <school>" and "Menus and nutrition may change; confirm allergens with dining staff" text, avoid logos, and send a descriptive `User-Agent` with a contact URL (issue 39).
- **Update (Q9 part, 2026-12-07):** `docs/DATA_SOURCES.md` records every host fetched, its `robots.txt` (none blocks the menu pages; UT Austin and Harvard FoodPro have none; `www.dining.harvard.edu` answers non-browser clients with a CDN 403, but only students' links point there), caching, and what to do if a school asks us to stop. The server now sends `User-Agent: CampusNutritionPlanner/1.0 (+https://campus-nutrition.netlify.app)` (tested). Still the owner's: terms review, asking dining offices, and approving the proposed "not affiliated" and allergen wording in that doc.

### 83. SEO and link previews: nothing is set [mostly fixed 2026-12-07, Q10 part]

- `<head>` has only charset, viewport, theme-color and one generic title: no meta description, Open Graph/Twitter card, canonical URL, `robots.txt`, `sitemap.xml`, or structured data, and the served HTML body is an empty `<div id="root">` (crawlers and chat apps that do not run JavaScript see nothing). Pasting the link into a group chat shows a bare URL.
- Opportunity: per-school public pages ("University of the Pacific dining menu today, with nutrition") are a natural discovery channel. Plan: meta + OG tags now, real `robots.txt`/`sitemap.xml` (issue 67), and prerender key public routes (for example `vite-ssg` or Netlify prerendering) so they are crawlable.
- **Update (Q10):** description, Open Graph and Twitter tags were added earlier; now also a canonical link and `og:url` that follow the current page, a per-page `og:title`, a 1200x630 `og-image.png` (regenerate with `node scripts/og-image.mjs`), `sitemap.xml` and a `Sitemap:` line in `robots.txt`. Still open: prerendering (the served HTML body is still empty, so chat apps see only the home-page tags) and structured data. Prerendering changes the build and hosting, so it waits for a decision.

### 87. Operations basics are undocumented or missing [confirmed from repo/docs]

- No uptime monitor or status page (also a way to keep the free Render instance warm), no error tracking, no documented backup/restore for MongoDB Atlas (verify the free M0 tier's backup limits), no `docs/DEPLOY.md` listing Render and Netlify environment variables and build settings, no staging or preview environment, no rollback procedure, no spending limit documented for the Claude API, no changelog or version tags, no incident runbook (issue 71).
- Fix: write `docs/OPERATIONS.md` (deploy, rollback, env vars, backups, monitoring, on-call checklist), set an Anthropic spend limit in the console, add UptimeRobot/Better Stack (free) with a `/api/status` check, and tag releases.

### 88. No in-product help, feedback or "how this works" [confirmed]

- There is no About, FAQ, "How your targets are calculated" explanation (formulas and DRI sources are in code comments and README only), data-sources page, feedback form, or "Report wrong menu or nutrition data" action. These build trust for a health tool and are the cheapest way to hear about scraper breakage (issues 7, 86).
- Fix: small `/about` and `/help` routes with plain-language explanations, a floating "Feedback" button that opens a mailto or form, and a "Report a problem with this food" link on every dining and common-food card.

### 90. Resilience and quality checks that PASSED (keep them passing)

- 15 corrupted-storage cases (invalid JSON, `null`, arrays instead of objects, wrong types, `nutrients: null`, a 3 MB value, `school=__proto__`, garbage plan/theme values) on 6 pages: **no blank screens, no uncaught exceptions, and no "NaN/undefined/null" text**.
- Three rapid clicks on "Add to food log" produced exactly **one** entry. Odd URLs (`/log?meal=<script>`, `/dining?school=__proto__`, `//evil.com`, `/login?next=https://evil.com`, `/%00`) caused no errors and **no open redirect**.
- Web Vitals locally (cached): LCP 56 to 200 ms, CLS 0.000, one 67 ms long task at 4x CPU slowdown. Structure: one `h1` per page, header/nav/main/footer landmarks, nav labelled "Main", `aria-current` set, no duplicate ids or broken label links.
- Dark theme contrast fully passes; reduced-motion emulation leaves no running animations; double-submit and scrapers' link checks (issue 73) hold.

## Round 6: found while implementing the plan (implementation agent, 2026-12-06)

### 91. Writes are refused from any origin except CLIENT_ORIGIN, including `vite preview` and deploy previews [confirmed, pre-existing]

- `requireTrustedWrite` (and before S3, the identical checks in `authRoutes` and `planningRoutes`) compares `Origin` with the single `CLIENT_ORIGIN`. Locally, `npm run preview` (port 4173) gets "This request could not be verified" when generating a plan or signing in, because the dev default is `http://localhost:5173`. Netlify deploy previews (`deploy-preview-N--site.netlify.app`) would fail the same way against the production API.
- Options (a security-policy decision for the owner): allow a comma-separated `CLIENT_ORIGIN` list (CORS and the guard), add the preview port to the development default only, or keep deploy previews read-only on purpose. The e2e tests start their own API with a matching `CLIENT_ORIGIN`.

### 94. R1 (show the app before the account check) must ship together with R2 [sequencing]

- While `/auth/me` is pending, `user` is `null`, so providers use the guest storage keys. Rendering pages before the check finishes would let a signed-in student see, and save into, guest data. The full-screen startup gate prevents that today. R4 was implemented without R1 (waking message, 45 s first check); R1 needs R2's data-safety work and the owner's approval.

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

### 97. The favicon is still the Vite starter logo [found 2026-12-07; owner decision]

- `client/public/favicon.svg` is Vite's purple lightning bolt, so the browser tab and bookmarks show another product's logo. It needs a real app icon (and a 180 px `apple-touch-icon.png` for iPhone home screens). This is a branding choice, so it is left to the owner; the share image (`og-image.png`) uses only the app name and colours.

## Feature and UX recommendations (ideas only, nothing implemented)

Based on the README feature list, the pages I rendered, and the code. Grouped by theme, with a rough priority:
**P1** = biggest value or removes a real pain point, **P2** = solid improvement, **P3** = nice to have. "Where" points at the
likely files. Every item should come with tests where logic is involved (the repo already has good unit-test habits).

### 100. What R1 and R2 would change, measured before building them [research 2026-12-07; owner decision]

The owner asked to hold R1 (show the app while the account check runs) and R2 (keep the last-known user while the check is unresolved) and to find out how they would turn out. Nothing here is implemented.

**Today.** The app shows "Opening your planner…" until `GET /api/auth/me` answers. It waits up to 45 s (`COLD_START_TIMEOUT_MS`), and after 4 s it adds "Waking up the server…". The free Render instance sleeps after about 15 minutes without traffic and takes up to about a minute to wake (22 s on 2026-12-07; the static site itself loaded in 0.6 s). Every first visit after a quiet spell waits on that screen, guests included, although a guest needs no account at all.

**What R1 would unlock, measured.** A throwaway probe answered the account check at once (as R1 would for a guest) and held every other API call for 25 s, like a cold start, then looked at each page after 3 s at phone size:

| Page | Usable at once? | Waits on |
| --- | --- | --- |
| Dashboard, Schedule, Profile | Yes, fully (local data) | only the status dot |
| Log Food: recent foods, manual entry, editing the log | Yes | - |
| Log Food: common-food search | No | `/api/common-foods` |
| Campus Dining | No (17 skeleton cards) | `/api/dining/pacific` |
| Meal Plan | No ("Updating this day…", 14 skeleton cards) | `/api/plans/generate` |

So R1 makes half the app instant. The other half (menus, plans and food search) needs the same sleeping server either way.

**A problem R1 would create: timeouts.** Today the 45 s account check wakes the server before any other call is made. Without the gate, the other calls reach the sleeping server themselves, and they give up sooner: plans after 12 s, menus after 20 s, food search after 10 s (axios default). None of them retries on its own. On a cold start, R1 alone would swap one calm waiting screen for error messages on Meal Plan, Dining and the search. R1 therefore also needs those calls to wait for a waking server: a longer first-call timeout or automatic retries with backoff while `/api/status` is not answering yet.

**Why R1 needs R2 for anyone who has signed in (issue 94).** While the check runs, `user` is `null`, so the food log, profile, schedule and plans are read from and written to the guest keys. A signed-in student would see the guest data (usually empty, so "my log is gone"), and anything logged in those seconds would be saved as a guest and disappear from view when the check finishes. R2's fix is to remember who last signed in on this device and use that account's keys until the check answers.

**R2's remaining risks.**

- **Session expired or revoked** (7-day lifetime, "signed out elsewhere"): the remembered account's data would show until the check says "signed out", which on a cold start is up to 45 s. On a shared computer, the next person could see it for that long. Signing out normally would forget the user, so this only affects sessions that ended without signing out on this device. The data is in this browser's storage either way; R2 would put it on screen.
- **Writes before the check answers:** the safe choice is to block saving with a banner ("Checking your account…") until the check confirms the user. That keeps data in the right place, but on a cold start a returning student could look at their day but not log food for up to a minute, the very thing they came to do.
- **Upgrade day:** devices signed in before R2 ships have no remembered user, so their first visit would still need the old gate (or the guest/account mix above). Checking for existing account-scoped keys (`*.user.<id>`) would identify them without a new key.
- R2 adds a new localStorage key (or a non-secret `cnp_signed_in` cookie). Per the project rules, adding a storage key needs the owner's approval.

**Options, cheapest and safest first.**

1. **Keep the server awake (no code).** A free uptime monitor pinging `GET /api/status` every 10-14 minutes, or a paid always-on Render instance (decision 1). This removes the cold start for everyone and every page, including menus and plans, which R1 cannot fix. It is already on the owner list (Q14). One always-awake free instance uses about 744 of Render's 750 free hours a month, so it only fits if it is the workspace's only free service. Owner decision: an outside service, and Render's free tier is meant to sleep.
2. **R1 for guests only (low risk).** Skip the gate when this browser has never had a signed-in account (no `*.user.*` keys). There is no account data to mix up, so R2 is not needed. It still needs the cold-start timeouts and retries above. Most first-time visitors are guests, so they would get the app at once.
3. **Full R1 + R2.** Everyone gets the local pages at once. Remembered accounts are read-only until confirmed, with the shared-computer window above. This is the largest change and needs careful tests: a failed first check then success, expiry during the wait, two tabs, and signing in as someone else.

**Recommendation:** option 1 first, since it is free or cheap and fixes the whole wait. Then option 2 if guests still wait. Leave option 3 unless the owner wants signed-in students to see their day during a cold start and accepts read-only logging and the shared-computer window.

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

- **P1 One-tap "Add" buttons everywhere food appears.** Dining cards, plan meals, and recent foods should have a visible
  **+ Add to Breakfast/Lunch/Dinner/Snack** split button that logs the default serving immediately with an **Undo** toast
  (undo already exists for removals), instead of navigating to a review page each time. Keep the review page as "Adjust".
  Where: `DiningFoodCard.jsx`, `MealCard.jsx`, `LogFood.jsx`, `FoodLogProvider.jsx`.
- **P1 "Log this meal as planned" button** on each planned meal in Meal Plan (adds all its foods in one tap), plus
  "Mark as skipped". Today users must review portions food by food.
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
- **P2 Keyboard shortcuts and a command palette** ("/" focuses search, "n" new food) for power users; the header search pill
  could become a real inline search box with suggestions instead of just a link to Dining.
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

## H11: agent usability walkthrough (2026-12-08)

**This is not a usability test.** The agent walked the first-visit tasks at
360 x 740 (a common Android size) as a new guest. It reviewed screenshots of
Dashboard, Log Food, Campus Dining (before and after picking a school), Meal
Plan, Schedule, Trends, Profile, Sign up and Help. An agent knows the app's
structure and can't show where real students get confused, hesitate or give up.
The plan item (5 students, think-aloud, on their own phones) is still open.

What worked:

- **Get started card:** first on the Dashboard, so the first action is clear.
- **Bottom navigation:** short labels; the active tab is obvious.
- **Campus Dining:**
  - a school list with the dining hall under each name;
  - after picking a school, meal period chips and macros per item are easy to scan.
- **Empty states** are encouraging and say what to do (Log Food "Your day starts
  here", Meal Plan).

Findings, most important first (none fixed yet):

1. **Fixed (2026-12-08):** **Meal Plan, first visit:**
   - "Refresh this day" and "Print / Save as PDF" are greyed out, and the reason
     ("Complete your nutrition profile and check your schedule") sits below them,
     under the AI switch and the meal timing panel. On a phone the reason is
     below the fold.
   - Suggestion: put the reason directly under the disabled buttons, or replace
     them with a "Set up your profile" button until the profile is complete.
2. **Fixed (2026-12-08):** **Calorie numbers:** Log Food quick picks show values like `316.54 kcal`,
   `536.8 kcal` and `122.22 kcal`. Two decimals suggest a precision the
   estimates don't have, and make the list harder to scan. Suggestion: whole
   calories in lists; keep decimals only for small amounts in grams.
3. **Fixed (2026-12-08):** **Get started, height and weight:** the boxes show `175` and `70` as
   placeholders. In the screenshot they read like values that are already filled
   in. A student might think they don't need to enter anything, or might save
   without noticing they weren't counted. Suggestion: use an empty box with a
   hint ("e.g. 175") or a lighter placeholder colour.
4. **Dashboard length:** for a new guest it is about 5 phone screens, and most of
   it is zeros (four macro cards, Daily nutrition, four micronutrient groups).
   Suggestion: until something is logged, fold "Daily nutrition" and
   "Micronutrients" behind one "See your targets" link.
5. **Fixed (2026-12-08, #51):** **Campus Dining: focus is lost after picking a school.**
   - The pressed school card is removed when the menu appears, so keyboard focus
     dropped to the page. Focus now moves to the dining hall heading.
   - **Correction:** the "Skip to content" link seen over the page in the
     screenshots is a Playwright artifact when it stitches tall screenshots. A
     probe showed the link stays off-screen (top -84 px) and unfocused. Ignore it
     in full-page and element screenshots.
6. **Log Food, meal choice:** "Log to meal" defaults by the time of day, which is
   good, but sits above the navigation bar and is easy to miss. A student might
   log breakfast as lunch. Suggestion: repeat the meal in the add button
   ("Add to lunch").

Next: run the real five-student round (H11) and check whether 1 to 3 show up
there before changing them, except 2 and 5, which are safe to fix any time.

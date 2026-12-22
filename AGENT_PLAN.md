# AGENT_PLAN: work plan, owner decisions and open tasks

Rules and commands are in `CLAUDE.md`. Findings are numbered in `AGENT_NOTES.md` ("issue 24");
feature ideas are lettered there ("group B"). Finished tasks were removed on 2026-12-11; the
history is in git, pull requests and release tags.

## 1. Protected core features (must never regress)

Every PR must leave these working. Rules and checks are in `CLAUDE.md`.

| Core feature | How it is protected today | Do not change without |
| --- | --- | --- |
| Guest use with no account (everything works signed out) | Data keys like `cnp.profile.v1`, `cnp.foodLog.v1` | A migration + test; keep key names and JSON shapes (users have data in their browsers) |
| Account keys `<base>.user.<id>` and `FoodLogProvider key={user?.id \|\| 'guest'}` | `accountStorage.js`, tests | Understanding issue 25 first; never merge guest data into an account silently |
| Sign up / sign in / sign out, 7-day cookie, scrypt hashes, CSRF header + Origin check, no-store on auth | `server/tests`, `npm run test:auth` | Updating tests in the same PR; never weaken a check to make a test pass |
| Profile -> nutrient targets (Mifflin-St Jeor + DRI tables) | `shared/requirements.js` tests | Cross-checking known values (example: 20 y male, 175 cm, 70 kg, moderately active = 2,633 kcal) |
| Food logging (validation of servings/dates, undo, history, totals) | `foodLog.test.js`, `shared/foodLog.js` | Keeping rejects for 0, negative, huge servings (verified) |
| Campus dining sources for 25 schools, 5-minute cache, stale fallback | `npm run test:dining` + fixtures | Adding/adjusting fixtures per school; never fetch live sites in unit tests |
| Planner: eligibility is conservative (positive labels required for vegan, halal, kosher, allergen-free) | `shared/planner.test.js` | Never relax `planningEligibility.js` rules; add tests when touching |
| Schedule add/edit/delete, overlap warnings | `schedule.test.js` | - |
| Theme (light/dark/system) applied before paint | inline script in `client/index.html` | A test that there is no flash |
| Calorie floor (1,200 female, 1,500 male, 1,350 unspecified; custom targets too) and no extreme goals in `shared/requirements.js` | requirements tests | Never lower floors; add tests for any new goal logic; minors rules (issue 57) |
| Resilience: corrupt localStorage never blanks a page; triple-click Add saves one entry; odd URLs cause no errors | e2e tests | Re-running them after touching storage, providers or routing |
| Public dining and common-food search work without MongoDB | server tests | Keeping those routes independent of `authStore.ready()` |

## 4. Task list

No open tasks (2026-12-22). New work starts as a row here.

## 5. Owner decisions, 2026-12-17 (final pass)

Turned on or done:

- Device sync is on for the live site (`SYNC_ENABLED=true` on Render).
- Render builds with `npm ci --ignore-scripts`.
- An UptimeRobot monitor (free, no card) checks `https://campus-nutrition-app.onrender.com/api/status` every 5 minutes, which keeps the free instance awake (about 744 of Render's 750 free hours a month, so keep this the account's only free Render service) and emails the owner on downtime. The GitHub keep-awake workflow is removed.
- GitHub: merged branches deleted automatically, Wiki and Projects off, Dependabot alerts and security updates on, private vulnerability reporting on. `main` requires the "CI result" check (ruleset set by the owner).
- Fixed: issue 25 (a signed-in student keeps their own entries when the account check fails).
- AI stays off on the live site (it costs money); the app hides every AI choice when the server has no key.

Closed as won't do, with the owner's agreement:

| Item | Why |
| --- | --- |
| S14 email verification and password reset (issues 32, 60) | Sending to students needs a domain the owner controls (Netlify subdomains can't take the DNS records) and Render's free plan blocks SMTP. See "Future possibilities". |
| H7 gentle mode | Large change touching every page; best designed with real students' feedback. |
| H10 reminders | Needs web push and a service worker; more upkeep than value now. |
| Offline mode and install to home screen (issue 46) | Service-worker caching can strand students on old versions; on iPhone an installed app gets separate storage. |
| Q14 backups and error tracking | Entries also live in each student's browser; Render keeps 7 days of logs. |
| S19 secret header between Netlify and Render (issue 68) | Defence in depth only; a mistake would break every save. |
| Q8 Terms page | Help and Privacy carry the health disclaimer; an unreviewed Terms page adds little. |
| Q9 asking schools for permission (issue 82) | Public menus, robots.txt honoured (the server checks it daily since 2026-12-22), "not affiliated" stated; adding a school includes the robots.txt and terms check (CLAUDE.md). |
| Q15 feedback button | No inbox to receive it. |
| S18 `security.txt` | Needs a yearly renewal; GitHub private vulnerability reporting covers it. |
| S20 pre-push hook, deploy only after CI | Every change reaches `main` through a PR that must pass "CI result". |
| Decision 3, Paperpillar licence | Checked: the free Figma Community file is CC BY 4.0, credited in About and README. |

### Future possibilities

- **Password reset by email:** with a domain the owner controls (about $10-15 a year), Resend's free plan (3,000 emails a month, no card) can send from it. Add the DNS records, store the API key on Render, then build reset links, verification, and a generic sign-up answer (issues 32, 60). Free subdomain services (for example is-a.dev) were considered but are unreliable for DKIM.
- **AI estimates and plans:** built and tested; set `ANTHROPIC_API_KEY` and the daily limits on Render to turn them on (costs money).

## 5b. Owner to-do list

Only things the owner can do, none required:

- Pin the repository on the GitHub profile; add `client/public/og-image.png` as the social preview (Settings, General).
- Keep two-factor sign-in on for GitHub, Netlify, Render, MongoDB Atlas and UptimeRobot.

## 6. Release history

Until 2026-12-13 each release was a pull request from `dev` to `main`. Since then every pull
request goes straight to `main`, and the `v<date>` tags list the releases.

- 2026-12-09: #2 Release 2026-12-09
- 2026-12-09: #7 Release 2026-12-09 (2): allergen notes, sign-in and sign-out sync wording
- 2026-12-09: #11 Release 2026-12-10: clearer everyday flow (UX phases 1-2), Help corrections
- 2026-12-09: #15 Release 2026-12-10 (2): returning-student pages, account pages, failure states (UX phases 2b-2d)
- 2026-12-10: #20 Release 2026-12-09 (3): Privacy page, Delete my account, test stability
- 2026-12-10: #33 Release 2026-12-10 (3): the redesign (phases A to J)
- 2026-12-11: #39 Release 2026-12-11: design part 2, 27 schools, review pass, evidence-based targets
- 2026-12-11: #42 Release 2026-12-11 (2): custom calorie and macro targets, faster CI
- 2026-12-13: #45 Release 2026-12-13: no cold start, targets that add up, simpler code

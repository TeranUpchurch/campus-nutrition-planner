# AGENT_PLAN: work plan, owner decisions and open tasks

Rules and commands are in `CLAUDE.md`. Findings are numbered in `AGENT_NOTES.md` ("issue 24");
feature ideas are lettered there ("group B"). Finished tasks were removed on 2026-12-11; the
history is in git, pull requests and release tags.

## 0. Goals (from the user)

1. Smooth, intuitive experience: clear next steps, real buttons, no dead ends, helpful empty/loading/error states.
2. Proper security: headers, abuse limits, safe sessions, privacy of health data, dependency hygiene.
3. Responsive and reactive: works 320 px to desktop, feels instant (optimistic updates, skeletons, offline tolerance), stays fresh across tabs/devices.

## 1. Protected core features (must never regress)

These work today (verified by tests and by driving the UI). Every PR must leave them working. The "smoke test" in section 3 checks them.

| Core feature | How it is protected today | Do not change without |
| --- | --- | --- |
| Guest use with no account (everything works signed out) | Data keys like `cnp.profile.v1`, `cnp.foodLog.v1` | A migration + test; keep key names and JSON shapes (users have data in their browsers) |
| Account keys `<base>.user.<id>` and `FoodLogProvider key={user?.id \|\| 'guest'}` | `accountStorage.js`, tests | Understanding issue 25 first; never merge guest data into an account silently |
| Sign up / sign in / sign out, 7-day cookie, scrypt hashes, CSRF header + Origin check, no-store on auth | `server/tests`, `npm run test:auth` | Updating tests in the same PR; never weaken a check to make a test pass |
| Profile -> nutrient targets (Mifflin-St Jeor + DRI tables) | `shared/requirements.js` tests | Cross-checking known values (example: 20 y male, 175 cm, 70 kg, moderately active = 2,633 kcal) |
| Food logging (validation of servings/dates, undo, history, totals) | `foodLog.test.js`, `shared/foodLog.js` | Keeping rejects for 0, negative, huge servings (verified) |
| Campus dining sources for 27 schools, 5-minute cache, stale fallback | `npm run test:dining` + fixtures | Adding/adjusting fixtures per school; never fetch live sites in unit tests |
| Planner: eligibility is conservative (positive labels required for vegan, halal, kosher, allergen-free) | `shared/planner.test.js` | Never relax `planningEligibility.js` rules; add tests when touching |
| Schedule add/edit/delete, overlap warnings | `schedule.test.js` | - |
| Theme (light/dark/system) applied before paint | inline script in `client/index.html` | Moving it only together with CSP work (task S2) and a test that there is no flash |
| Calorie floor (1200/1500 kcal) and no extreme goals in `shared/requirements.js` | requirements tests | Never lower floors; add tests for any new goal logic; minors rules (issue 57) |
| Resilience: corrupt localStorage never blanks a page; triple-click Add saves one entry; `?meal=`/odd URLs cause no errors or redirects (all verified in round 5) | `extra.mjs corrupt | double`, tests | Re-running those checks after touching storage, providers or routing |
| Public dining and common-food search work without MongoDB | server tests | Keeping those routes independent of `authStore.ready()` |

## 2. Rules of engagement for the agent

- **Branch flow (owner, 2026-12-06):** agent work goes on `agent/*` branches (one commit per task) and reaches `dev` by pull request. `dev` is for testing; releases go `dev` -> **`main`, the branch the live site (Netlify) and API (Render) deploy from** (owner, 2026-12-11; `web-server` is no longer used). Never commit directly to `main` or `dev`. Do not push, merge, or change Render/Netlify settings or env vars unless the user says so in this conversation.
- **Never delete or rewrite existing user data formats.** Add fields, do not rename keys. If a change needs a migration, write it, test it with old fixtures, and keep reading the old format for at least two releases.
- **No changes outside the task's listed files** unless the PR explains why. Do not reformat unrelated files (the format check is strict; run `npx prettier --write <only your files>`).
- **Tests first for logic changes** (write the failing test, then the fix). UI changes need the visual check in section 3.
- **Do not hit the live site with anything but single read-only GETs.** Use the local API (`PORT=5000 node server/src/server.js`) and `npx vite preview --port 4173` (proxies `/api`). Do not create accounts on production.
- **Ask the user before:** adding paid services or secrets (email provider, Sentry, CAPTCHA), data-model changes that need migrating accounts, enabling a CSP in enforcing mode, changing copy about health/safety, deleting branches.
- Keep each PR description in this format: _What changed / Why (issue numbers) / How verified (commands + smoke test result) / Risk and rollback_.
- Rollback = `git revert <merge commit>`. Keep every change revertible on its own; ship risky changes behind a small flag (a constant in `client/src/utils/constants.js` or an env var) when feasible.
- When a task is done, remove its row from section 4 (mark a partly done one **(part)**). Add any new issue you find to `AGENT_NOTES.md` with a number.

## 3. Verification checklist (every PR)

- `npm run lint`, `npm run format:check`, `npm test`.
- Browser tests for what you touched (`npx playwright test <file> -g "<name>"`), then the
  whole Chrome suite once before opening the PR. CI adds Firefox and WebKit.
- UI changes: look at screenshots at 390 px and 1280 px, in light and dark.
- Say in the PR what was and was not run; never claim a check that did not run.

## 4. Task list (ordered; do not start a task before its dependencies are done)

Open tasks only; **(part)** means partly done. Risk: **L** low (copy/CSS/config), **M** medium (logic with tests), **H** high (data, auth, deploy behaviour: ask the user first).

### Phase S: Security hardening (about 3-5 days; start after C1-C2)

| ID | Task | Issues | Files | Depends | Risk | Done when |
| --- | --- | --- | --- | --- | --- | --- |
| S11 | Enforce CSP after a week of report-only data (user approval) | 31 | `_headers` | S2 | H | No violations in real traffic |
| S14 | Email verification + password reset (needs the user's email provider decision); delete unverified accounts after 7 days; generic signup response | 60,32 | auth routes, new model fields, `Auth.jsx` | S4, user decision | H | Pre-hijack scenario test fails to take over an email |
| S18 (part) | Real `robots.txt`, `/.well-known/security.txt` (owner: contact), 404 status for missing assets/dotfiles ✓, noindex not-found page ✓ | 67 | `client/public/`, `_redirects`, `PlaceholderPage.jsx` | - | L | `curl -I` shows 404 for `/.env` and `/assets/missing.js` |
| S19 (part) | (Optional) secret header injected by Netlify and required by Express for non-GET (owner); trim root JSON ✓ | 68 | `netlify.toml`/`_redirects`, `app.js` | S3 | M (misconfig breaks writes; stage carefully, ask the user) | Direct calls to Render without the header get 403 for writes; site works |
| S20 (part) | Repo/deploy hygiene (user actions + docs): deploy only after CI passes, 2FA, `CODEOWNERS`, pre-push hook, gitleaks in CI, SHA-pinned Actions, `npm ci --ignore-scripts` ✓ (CI) | 69,39 | `.github/`, hooks, docs | C2 | L | CI includes gitleaks; docs list settings the user must toggle |

### Phase R: Reliability and cold-start UX (about 3-4 days; can interleave with S)

| ID | Task | Issues | Files | Depends | Risk | Done when |
| --- | --- | --- | --- | --- | --- | --- |
| R1 | Render the app shell and public pages immediately; show a small "checking account" chip instead of the full-screen gate | 24 | `App.jsx`, `AuthProvider.jsx` | S5 | M | Guest pages usable while `/auth/me` is slow (simulate 8 s delay in a test) |
| R2 | Keep last-known user as a hint while the check is unresolved; block saves with a banner if the session is unknown; never write to guest keys for a signed-in user | 25 | `AuthProvider.jsx`, providers | R1 | H (data safety; careful tests) | Test: failed first check then success keeps the account's data visible and writes to the right key |

### Phase Q: Quality, compliance and operations (round 5 findings; Q1-Q3 are core stability, do them early)

| ID | Task | Issues | Files | Depends | Risk | Done when |
| --- | --- | --- | --- | --- | --- | --- |
| Q8 (part) | Legal and policy pack (About, Help and a Privacy draft exist) (drafts, **need legal review and the user's approval**): `LICENSE`, `/privacy`, `/terms`, `/about`, `/help`, attributions (USDA CC0, General Sans, template), health disclaimer, contact address, storage notice | 81,88 | new routes/pages, `LICENSE`, README | user decisions | H | Pages linked from the footer and sign-up; marked "draft" until approved |
| Q9 (part) | Data-source terms: `docs/DATA_SOURCES.md` (terms/robots per school, contacts, permission status), "not affiliated" copy, request permission/official feeds (user action) | 82 | docs, footer copy | - | M | One row per school with status; copy approved |
| Q14 (part) | Operations pack: `docs/OPERATIONS.md` (deploy, rollback, env vars, backups, restore drill), uptime monitor on `/api/status`, error tracking, Anthropic spend limit, release tags, changelog | 87,71 | docs, hosting settings (user) | - | L | Runbook exists; monitor alerts to the user's email; a restore was rehearsed once |
| Q15 (part) | In-product help and trust: "How your targets are calculated" page ✓, data sources ✓, feedback button, "Report a problem with this food" on cards | 88 | new pages/components | Q8 | M | Feedback arrives at an inbox the user owns |

### Phase H: Human-centred improvements (psychology and ethics; start after U1-U8, ask the user to approve copy)

See "Human factors" in `AGENT_NOTES.md` for the reasoning. Every task here needs the user's approval of wording because it touches health messaging.

| ID | Task | Issues | Files | Depends | Risk | Done when |
| --- | --- | --- | --- | --- | --- | --- |
| H3 (part) | Dining page: meal-period tabs, collapsed stations, compact cards (kcal + protein, expandable details), "Recommended for you" shelf | 56 | `CampusDining.jsx`, `DiningFoodCard.jsx`, CSS | H2 | M | Menu visible without scrolling past dessert stations; ordering is unit-tested |
| H7 | "Gentle mode": option to hide calorie numbers and show balance/protein/fruit-veg/hydration instead; supportive microcopy; no red "over" states | Human factors | dashboard, nutrition components, profile preference stored per account | H5 | M | Toggle persists; screenshots reviewed by the user |
| H10 | Smart reminders (opt-in): "dining hall opens in 30 min", never guilt; snooze/stop | notes C | needs PWA/push (Phase F) | D3 | H | Only after explicit consent flow |
| H11 | Usability test round: 5 students on phones, think-aloud, record findings in `AGENT_NOTES.md` | all | - | H2-H6 | L | Findings triaged into new tasks |

## 5. Open decisions for the owner

1. Render plan: stay on the free instance (cold starts) or pay for always-on.
2. Email provider and sender domain for password reset and verification (S14): "decide later".
3. Who checks each new school's data terms (Q9; robots.txt checks are in `docs/DATA_SOURCES.md`).
4. Paperpillar-derived design: confirm the template licence allows public use before launch.

## 5b. Owner to-do list (kept up to date by the agent; nothing here is started without the owner)

The owner asked (2026-12-07) to keep working on what does not need them and to collect these for later. Each item says what the agent needs back.

**Owner decisions, 2026-12-09:** sync text on Profile → Account approved as written; "Delete my synced data" text approved as written; sign-out note while sync is on: "Your entries will be removed from this browser. Your account keeps the last 90 days, so they come back when you sign in." (shorter version); leaf favicon kept. Privacy page: the agent drafts it (`docs/PRIVACY_DRAFT.md`, not live) for the owner's review; it must ship before `SYNC_ENABLED` is turned on. Email provider (S14): decide later. Other items at the agent's judgment, nothing costly or high-upkeep: the agent prepared the H11 kit (`docs/USABILITY_TEST.md`); S11 CSP enforcement and the H3 shelf/desserts-last stay parked.

- **Privacy draft needs the owner:** fill the **[owner]** items in `docs/PRIVACY_DRAFT.md` (contact, Anthropic terms/retention, hosting regions, log retention, account-deletion promise, under-18 policy, effective date), then approve; the agent turns it into `/privacy` and links it.
- **LICENSE for the public repo:** there is none, so the code is "all rights reserved" by default and others may not reuse it. If you want it open source, pick one (MIT is the simplest); code a collaborator wrote is theirs too, so check with them first. Nothing breaks without one.
- **H11:** run the 5 sessions with `docs/USABILITY_TEST.md` and hand back the filled templates.

**Owner decisions, 2026-12-08, third round (sync and others):** device sync is on for every signed-in account (no opt-in), with no first-sync notice; new key `cnp.sync.v1.user.<id>` approved; last write wins per entry; free database tier with a 90-day history cap; meal plans don't sync. The sign-out dialog (S17) and Account section (S7) copy is approved. Email provider (S14): still later. **Before `SYNC_ENABLED` is set on Render, the Privacy page must describe sync.**

**Owner decisions, 2026-12-08, second round:** device sync: write the design doc (D1), then build (D2-D4); sessions (S7): sign out everywhere, end other sessions on a password change, cap sessions per account, all in a new Account section on Profile; passwords (S8): strength meter and bundled common-password list only, no outside service; shared computers (S17): ask on every sign-out whether to remove this account's data from the browser; usability (H11): the agent does a walkthrough itself (not a substitute for real students); PWA: not now. Also: self-host the font and split the download.

**Owner decisions, 2026-12-08** (these settle the matching items below):

- M14 AI notice approved as written (S9 copy for food estimates). Launch it on with a lower daily cap: the owner sets `AI_LOG_DAILY_LIMIT` (for example 25) on Render.
- Support line: keep it unlinked ("campus health services can help").
- Water: no goal; keep the neutral count.
- R1/R2: leave the account check as it is.
- H8: build it. No "lose weight" goal under 18, gentler copy, and a "prefer not to say" sex option that uses averaged targets.
- S14 email provider: decide later.
- S11 CSP: keep it report-only; no enforcement planned.
- M12 "complete this day": skip.
- M10 goal weight or trend-adjusted targets: neither.
- Q8/Q15: draft About, Help and Attributions pages now. Privacy and Terms wait for the owner and legal review.
- H7 gentle mode: not now.

**Hosting and account settings (only the owner can change these)**

- Render: free instance (cold starts) or paid always-on (decision 1). Render auto-deploy only after CI passes (S20).
- Render origin bypass (S19, issue 68): agree a secret header for Netlify to add and Express to require on writes; the agent writes the code, the owner sets the env var on both hosts.
- Writes from deploy previews and `vite preview` (issue 91): allow-list extra origins in the Render env, or accept it.
- GitHub: 2FA for collaborators; GitHub Pro or a public repo for branch protection and secret scanning (issue 69).
- Uptime monitor on `/api/status`, error tracking and an Anthropic spend limit (Q14).
- Optional: Render build command `npm ci --ignore-scripts` (CI already installs this way and passes; S20).

**Security choices**

- Email provider and sender domain for verification and password reset (decision 2; S14, issues 32, 60).

**Wording to approve (Phase H and legal)**

- Allergen and "not affiliated" disclaimers (issues 38, 82) and any new health copy.
- "Recommended for you" shelf and desserts-last ordering on the dining page (H3, issue 56).
- Legal pages, licence and attributions (Q8, issue 81), in-product help and feedback (Q15, issue 88).
- `security.txt` contact address (S18, issue 67).
- Confirm the Paperpillar template licence (decision 4).

**Data and features**

- Which schools next and who checks each school's data terms (decision 3, Q9).

**Housekeeping**

- Move the large `docs/` PDF/PPTX files elsewhere if clones get slow (issue 10).

## 6. Release history

Each release is a pull request from `dev` to `main`; its description lists what changed and
how it was checked. Details of earlier work are in git history and the merged pull requests.

- 2026-12-09: #2 Release 2026-12-09
- 2026-12-09: #7 Release 2026-12-09 (2): allergen notes, sign-in and sign-out sync wording
- 2026-12-09: #11 Release 2026-12-10: clearer everyday flow (UX phases 1-2), Help corrections
- 2026-12-09: #15 Release 2026-12-10 (2): returning-student pages, account pages, failure states (UX phases 2b-2d)
- 2026-12-10: #20 Release 2026-12-09 (3): Privacy page, Delete my account, test stability
- 2026-12-10: #33 Release 2026-12-10 (3): the redesign (phases A to J)
- 2026-12-11: #39 Release 2026-12-11: design part 2, 27 schools, review pass, evidence-based targets
- 2026-12-11: #42 Release 2026-12-11 (2): custom calorie and macro targets, faster CI

When you finish a task, add one line here only if it is a release; otherwise the pull request
description is the record.

# Privacy (source notes for the live /privacy page)

**Published** as `client/src/pages/Privacy.jsx` (effective December 9, 2026).
Keep this file and the page in step: this one holds the code references behind
each statement. When the policy changes, update both and the page's
`PRIVACY_EFFECTIVE` date.

**Status:** draft for the owner's review (plan task Q8). It is not linked from
the app and is not legal advice. Before it ships as `/privacy`, the owner (and,
if possible, someone who knows student-privacy rules) should check it. Items
marked **[owner]** needed a decision or a fact only the owner has; all were
filled in on 2026-12-10. **Effective:** is set to the date `/privacy` goes live.

Every statement below was checked against the code on 2026-12-09; the file and
setting behind each one is noted in the margin comments so it can be re-checked
when the code changes.

---

## Campus Nutrition Planner: what we keep and why

Campus Nutrition Planner helps you plan meals from your campus dining menu, log
what you eat, and see your daily nutrition. This page explains what information
the app uses, where it is kept, and how to remove it.

This is a student project with no support inbox. Everything on this page you
can do yourself in the app, including deleting your account.

<!-- Owner decision 2026-12-10: no public contact address. Trade-off: some
privacy laws expect a way to reach the operator; revisit if the app grows
beyond a student project or a school asks for one. -->

### You can use it without an account

Without signing in, everything you enter stays **in this browser only**: your
profile, food log, schedule, meal plans, saved foods, water, notes, weight and
activity. We never receive it.

<!-- client/src/data/*.js: localStorage keys cnp.*.v1 -->

### If you create an account

We keep:

- **Your name, email address and a scrambled form of your password** (a
  one-way hash; we cannot read your password).
  <!-- server/src/models/User.js; passwords hashed in services/passwords.js -->
- **Sign-in sessions:** a random code in a cookie so you stay signed in. A
  session ends after 7 days, when you sign out, or when you use "Sign out
  everywhere". You can be signed in on up to 10 devices at once.
  <!-- routes/authRoutes.js: SESSION_MAX_AGE, MAX_SESSIONS; models/Session.js TTL -->

### Syncing between your devices

<!-- Publish this section only once sync is turned on (SYNC_ENABLED). -->

When you are signed in, the entries you make are saved to your account so they
show up on your other devices: your profile, food log, exercise, saved foods,
schedule, water, notes, weight and weight unit. **Meal plans are not synced**
and stay on each device.

- Dated entries (food, exercise, water, notes, weight) are kept on our server
  for **90 days**, then removed from the server. They stay in your browser.
- You can see when your entries last synced, and you can **delete the server
  copy** at any time in Profile → Account → "Delete my synced data".
- When you delete an entry, the deletion is kept for 90 days so your other
  devices also remove it, then it is erased.

<!-- shared/syncRecords.js (SYNC_HISTORY_DAYS), models/SyncRecord.js TTL -->

### AI features (Claude, by Anthropic)

Some features send information to Anthropic's Claude AI, which returns an
answer. They only run when you use them:

- **AI food estimates:** the text you type (for example "a turkey sandwich and
  an apple") is sent to estimate its nutrition. Don't include your name or
  other personal details. A notice says this before you use it.
- **AI meal plans** (when turned on): your daily nutrition targets, eating
  pattern, health focus, meal times and today's menu items are sent so Claude
  can choose among the menu options. Your name, email, age and weight are not
  sent.

<!-- services/claudeFoodEstimator.js; shared/planner.js aiPlanningContext -->

Anthropic handles this under its
[Commercial Terms](https://www.anthropic.com/legal/commercial-terms) and
[Privacy Policy](https://www.anthropic.com/legal/privacy). It does not use what
the app sends to train its models, and it deletes it within **30 days**
(longer only if its safety systems flag a request as breaking its usage
policy, up to 2 years).

<!-- Checked 2026-12-10: privacy.anthropic.com "How long do you store my
organization's data?" and the API data-retention docs. The app uses
claude-haiku-5-5 and claude-sonnet-5-5, not "Covered Models"; no zero data
retention agreement. Re-check if the models change. -->

### Other services the app uses

- **Hosting:** the website is served by Netlify, the server runs on Render, and
  account data is stored in MongoDB Atlas. The server and the database both
  run in Oregon, US.

<!-- Checked 2026-12-10 in the dashboards: Render service region Oregon;
Atlas cluster AWS / Oregon (us-west-2), free tier, backups off. -->

- **Dining menus** come from each school's public dining website. Our server
  fetches them; your information is not sent.
- **Barcode lookups** send only the barcode number to Open Food Facts, from our
  server.
- **No ads, no analytics or tracking scripts, and no third-party fonts.** The
  typeface is served from our own site.

<!-- services/barcodeService.js; client/index.html; assets/fonts -->

### Server logs

Our server writes a short log line for each request: the time, the page path
(without what you searched for), the response code and how long it took. Logs
contain **no names, emails, IP addresses, search text or cookies**. Rate limits
use a scrambled form of your connection address that cannot be turned back
into it and is not kept between restarts.

<!-- middleware/requestLog.js -->

Our host keeps these logs for **7 days**, then deletes them.

<!-- Render Hobby workspace: 7-day log retention (render.com/docs/logging),
checked 2026-12-10. Changes if the plan is upgraded (Pro: 14 days). -->

### Your choices

- **Download your data:** Profile → "Download my data" gives you a copy of
  everything this browser holds (and the synced copy, when sync is on).
- **Remove it from a browser:** when you sign out, tick "Also remove my entries
  from this browser". Useful on shared computers.
- **Delete the synced copy:** Profile → Account → "Delete my synced data".
- **Delete your account:** Profile → Account → "Delete my account" (asks for
  your password) deletes your account, the entries synced to it and every
  sign-in straight away, and removes that account's entries from the browser
  you use. Other browsers keep their own copy until you remove it there (sign
  out and tick "Also remove my entries from this browser").

<!-- server/src/routes/authRoutes.js POST /auth/delete-account;
services/authStore.js deleteAccount -->

### Students under 18

The app is meant for university students **18 and over**. If you are under
18, please don't create an account; without one, nothing you enter leaves your
browser. The app also never offers a "Lose weight" goal to anyone whose
profile age is under 18.

### Health information

Nutrition targets are general estimates from public guidelines (US Dietary
Reference Intakes), not medical advice. If food, weight or exercise worries
you, your campus health or counseling service can help.

### Changes

**Effective:** PUBLISH_DATE.

If this page changes, the date above changes with it, and any change to what
we collect or share is also noted in the app.

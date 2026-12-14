# Dining plan creator

The Meal Plan page shows plans for today and the current Monday–Sunday week
using each date's published Marketplace menu, the student's profile,
recurring schedule, and foods logged on that date.

## Using it

1. Save a complete nutrition profile and select Pacific in Campus Dining.
2. Add schedule events if needed. An empty schedule is allowed.
3. Open **Meal Plan** from the navigation or the dashboard. Meal Plan plans the
   day on screen automatically. Other days are planned when you open them, or all
   at once with **Plan all 7 days**. The Dashboard does not start planning.
4. Review foods, published serving sizes, locations, and suggested eating times.
   Swap a meal, edit portions, or keep a meal during regeneration.
5. Choose **Log as planned** to save the meal as shown (Undo is in the
   message), or **Log with changes** to select what was actually eaten and
   adjust portions first. Only saved food contributes to consumed totals.
6. Log food from the planner or from **Log Food**. The plan automatically
   updates the remaining suggestions for the affected date when you return to
   Meal Plan. **Refresh this day** is available to retry or
   check again.

## Weekly meals and schedule

Choose **Next 7 days** to see saved plans for today and the six days after it
(a rolling week, so on a Saturday it shows next week too). Earlier days of this
calendar week that have a saved plan are under **Earlier this week**; days not
planned yet say "No plan yet". **Plan all 7 days** plans them. Each date uses its own menu, intake, and recurring weekday
events. Earlier saved days remain visible. Dates without published eligible
foods show plan notes. Generation runs one day at a time and shows progress.
**Stop** retains completed days. Errors appear per day alongside any saved
plan. **Refresh all 7 days** is available for a manual update.

Choose **Meals** for the seven daily summaries, or **Schedule** for a combined
calendar of suggested meals, classes, work, workouts, and other events.
The calendar uses Pacific campus time, supports horizontal and vertical
scrolling, and puts overlapping events in separate columns.

Meal timing supports 15–60 minutes to eat and a 0–30 minute buffer around
events (defaults: 25 and 10). A complete free eating slot is preferred.
When none fits, only nonconflicting portions of service time are displayed,
split around events if needed. Shorter available portions are labeled.
Only when no free portion remains does the calendar include an overlapping
meal, with a visible conflict notice. Unavailable or elapsed service is
never replaced with invented availability. Brunch maps to lunch; snacks
require a published service period.

**View day** opens a current or future date for portions, swaps, kept meals,
and menu verification. Future suggestions cannot be logged as food eaten;
logging becomes available on that campus date. Planning never writes food logs.

Plans remain browser-local and separated by account and date. Existing
single-day saved plans still load. Refreshing or switching between Today,
Next 7 days, and a day restores the relevant saved plans. Storage failures
keep the in-memory plan visible with an explicit warning. Changes to the
profile, schedule, intake, settings, or the checked menu trigger regeneration
for affected dates. The weekly meals and calendar immediately exclude meal
categories already logged for today.

## Enabling Claude

AI uses the Anthropic Messages API, initially configured for
`claude-sonnet-5-5`. Add the key only to the ignored local `server/.env`,
or the backend host's private environment, and restart the server:

```dotenv
ANTHROPIC_API_KEY=
AI_MODEL=claude-sonnet-5-5
AI_TIMEOUT_MS=4500
AI_DAILY_REQUEST_LIMIT=100
```

Optional time budgets: `PLAN_MENU_TIMEOUT_MS` (default 6500, menu fetch; a slow
source returns 504) and `PLAN_TOTAL_BUDGET_MS` (default 9000, the whole request;
AI is skipped and the menu-based plan returned when less than 300 ms remain).

Put your real value after the key's equals sign locally. Do not paste it into
the client, a VITE_ variable, a screenshot, a chat, or a committed file.

Signed-in students use AI recommendations by default and can turn them off
with **Use AI recommendations**. The browser remembers that choice for the
account. Guests receive menu-based plans without database access. Missing credentials, AI timeouts,
provider failures, refusals, incomplete output, or invalid choices produce a
clearly labeled menu-based fallback when eligible dining data exists.

Provider access is confined to a server adapter. The browser never receives
the key, request headers, or provider error bodies. The AI receives vetted
meal options, target amounts, preferences, kept-meal totals, and eating times.
It does not receive names, email addresses, body metrics, schedule titles, or
food-log notes.

The adapter requests low effort for the bounded selection task and uses the
[Messages API](https://platform.claude.com/docs/en/api/http/messages/create)
and [structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs).
A model/provider change still needs representative quality, cost, and latency
checks before deployment.

## Planning rules and limitations

- Foods must belong to the requested school's exact menu date and meal period.
  Quantities and nutrition are computed from the retained source snapshot.
- Strict dietary requirements need positive published labels. Missing labels
  or conflicting information exclude an automatic suggestion; absent allergens
  in a list do not establish absence or preparation/cross-contact guarantees.
- Meal-building rules use food names and nutrient information to keep desserts,
  drinks, and condiments from becoming a main meal. These hints do not certify
  ingredients or dietary compatibility.
- Menus with incomplete nutrition can still yield eligible main-meal foods.
  Unknown values stay unknown, and source portions without a published size
  default to one serving. Target fit is limited by published information.
- Existing targets are shared with the dashboard. Target closeness is a ranking
  preference; source availability, restrictions, timing, and bounded portions
  constrain the choices. The planner does not force an entire unmet daily
  target into one remaining meal.
- Suggestions remain available until the published service closes, even after
  their suggested eating time has passed.
- Logged meal categories and expired service periods are omitted from the
  remaining plan. Existing food logs are never rewritten during generation.
- The opened day is checked against its menu on restoration, window focus, and
  every five minutes while the planner is mounted. Failures retain the dated
  snapshot with a notice. No menu from another date is substituted.
- Meal logging writes the selected foods together. Stable entry IDs prevent
  repeated clicks from duplicating a meal. Storage failures do not report a
  successful save.
- Plans are browser-local. Account-owned cloud syncing remains separate work.
- The API accepts dates from today through the next 14 campus days. The UI
  shows the current calendar week and generates only today and future days.

## Limits and performance

Finished plans are cached on the server for 2 minutes, keyed by a hash of the
normalised request (and, for AI plans, the account). A repeat of the same request
is answered from the cache and does not count against the generation limit: 12
plans per IP per minute, after a 60-per-minute limit on all requests. AI plans
that fell back to the menu-only planner are not cached, so AI is tried again. A
full week uses up to seven individual requests, with no automatic retries. Only
the day on screen is planned automatically (plan task R6). Paid AI
requires the existing account session and allows 30 requests per account per
hour. Provider calls have two concurrent slots and a configurable daily cap
(default 100 attempts). AI limits are process-local, reset on restart, and
need a shared store when deploying multiple server instances.

The request body is capped at 96 KB, with up to 100 schedule events, 250
selected-date log entries, and four kept meals. Provider input is capped at
30 KB, output at 1,400 tokens / 64 KB, with no automatic retries.

Generation gives the menu up to 6.5 seconds and bounds the subsequent AI call
to its configured timeout and remaining nine-second request budget. These
are service deadlines, not a guarantee of network latency. The underlying
shared dining fetch may continue to refresh its cache after a planning
timeout. The client allows 12 seconds for the response.

Live Claude quality, cost, and complete request latency have not been
benchmarked without provider credentials. Automated tests use a mocked
provider and saved menu fixtures; a public live-menu check additionally
verifies real source compatibility.

## Verification

Run from the repository root:

```bash
npm run test:planner
npm run test:schedule
npm run test:dining
npm run test:food-log
npm run test:auth
npm run lint
npm run format:check
npm run build
```

The planner suite covers source fidelity, servings, target parity, service
times, schedule buffers, brunch, restrictions, missing data, kept meals,
partial-day intake, saved plans, AI selection validation, timeouts/refusals,
request limits, authentication, origin checks, and safe error responses.

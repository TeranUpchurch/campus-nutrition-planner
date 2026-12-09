# AI nutrition plan creator: proposed implementation plan

Status: implemented locally. See [Planner setup and behavior](PLANNER.md) for the current feature, configuration, limits, and verification.

The proposed plan below records the original design. Claude Sonnet 5.5 was selected as the initial API model; provider credentials are optional, with menu-based fallback.

## The idea

The student presses **Create today's plan**. The app uses their nutrition
profile, today's dining menu, schedule, and food already logged to suggest
what to eat, how much, where, and when. They can swap a meal, edit portions,
and log what they actually ate.

Dining hall food is the default. The first version chooses entirely from
published campus foods. If the menu cannot cover a meal or target, explain
the gap and let the student add their own food.

## Grounding in the existing documents

- [Requirements analysis](<Initial Requirements Analysis Document  (1).pdf>),
  sections 2-4: personalized campus meals, schedule and dining-hour awareness,
  quantities, accept/reject controls, manual alternatives, updated
  recommendations after logging, and daily goals beside consumed amounts.
  The initial generation performance goal is under ten seconds.
- [System design](<Initial System Design Document (3) (2).pdf>), sections 4.1,
  4.4, and 5: a meal recommendation service combines the profile, schedule,
  dining data, and an LLM. Planning continues if the LLM is unavailable.
  Recommendations and nutrition appear on a responsive dashboard.
- [Test document](<Initial Test Document -1 (3).pdf>): verify inputs,
  interactions, failures, responsiveness, and LLM performance.

The requirements, design, and test PDF copies in the top-level Documents
folder are byte-for-byte identical to these copies.

## Current foundation

The app already has live Pacific Marketplace menus, personalized nutrition
goals, weekly schedules, serving-aware food logs, campus-local dates, and
account sessions. Dining logs retain their source and original nutrition.
The dashboard currently shows logged meals; recommendations are missing.

Profiles, schedules, and logs are stored in the browser separately for each
account and guests. There is no AI provider integration or saved-plan feature.

## First release

Plan **today at Pacific's Marketplace**, the currently integrated dining hall.
Support breakfast, lunch, dinner, and optional snacks only when published
foods and service periods support them. Handle weekend brunch explicitly.

Include generation, practical portions, meal timing, brief explanations,
individual meal swaps, portion edits, logging, and updates to remaining meals.
Save plans using the existing account-specific browser storage pattern.

Weekly planning, more dining halls, groceries, conversational goal changes,
and cloud syncing follow later. Do not depend on unpublished future menus.

## Generation flow

1. **Collect context.** Validate the saved profile, selected school, today's
   schedule, and today's logged foods. Explain missing profile setup; an empty
   schedule is allowed. Use campus time for the date and remaining windows.
2. **Fetch the real menu on the server.** Reuse the dining service and cache.
   Bind candidates to school, cafe, date, service period, station, source item
   ID, published serving, and nutrition snapshot. Lunch availability does not
   imply dinner availability.
3. **Check restrictions before AI selection.** Separate known compatibility,
   known conflicts, and unknown information. An omitted allergen is not proof
   of absence. Exclude unverified candidates where a restriction needs proof.
   Do not infer preparation guarantees such as halal or kosher from a name.
   Explain when source information cannot establish a match.
4. **Find possible eating times.** Intersect published service hours with free
   schedule windows, using an explicit, adjustable meal duration and buffer.
   Do not invent hours or travel times. Respect brunch, closed service
   periods, and windows that have already passed. Report impossible slots.
5. **Build feasible combinations.** Reuse target, serving, and unit conversion
   rules. Account for food already logged. Rank combinations by calorie and
   macro fit, available micronutrients, preferences, variety, and practical
   portions. Restrictions and availability are required; closeness to targets
   is a preference. Report gaps rather than forcing an impossible fit.
6. **Ask AI to choose and explain.** Send a compact set of eligible foods and
   combinations, target gaps, and allowed windows. Request structured
   candidate IDs, bounded quantities, and short reasons. The AI cannot create
   foods, nutrition facts, serving facts, or hours.
7. **Validate and recalculate.** Resolve IDs against the exact menu snapshot.
   Check portions, restrictions, timing, and response shape. Compute totals
   from source data rather than AI-written totals. If AI fails, times out,
   or returns an invalid plan, use the feasible rule-based result and label
   that mode clearly.

Missing nutrition stays unknown. Show data coverage and prefer foods with
useful published information; do not promise complete micronutrient coverage.
Stale menus keep their exact date and a freshness notice. An unavailable
menu gives a useful empty state, never foods borrowed from another date.

## Dashboard behavior

Add **Create today's plan** above meal recommendations. Each meal shows its
time, dining hall/station, foods, portions, known nutrition, and short reason.
Label consumed totals and projected totals clearly.

- **Swap:** replace one meal with an eligible alternative; preserve meals the
  student chooses to keep during regeneration.
- **Edit portions:** recalculate projected totals immediately.
- **Log meal:** review actual portions and save through the existing food log.
  Recommendations contribute to intake only after logging.
- **Update remaining meals:** incorporate new intake without rewriting logged
  foods. Prevent duplicate logging from repeated clicks.

After relevant profile, schedule, or menu changes, mark the plan for review
and offer an update instead of silently replacing selected meals. Retain
source snapshots across refreshes and report browser-storage failures.

## Implementation sequence

1. **Shared data and calculations.** Define plan, meal, candidate, source, and
   nutrition-coverage shapes. Make pure target and serving/unit calculations
   reusable by the server without duplicating formulas or changing current
   dashboard results.
2. **Planning engine.** Add eligibility checks, service-hour parsing, schedule
   windows, bounded portion selection, scoring, and a rule-based daily plan.
   This also supplies the fallback when AI is unavailable.
3. **Generation endpoint and AI adapter.** Add a proposed
   POST /api/plans/generate route, controller, planning service, provider
   adapter, and result validation. Accept bounded, validated profile and
   current-day context; fetch menus server-side. Recalculate targets and
   intake instead of trusting arbitrary client totals.
4. **Dashboard and saved plans.** Add a client service/hook, account-specific
   plan storage, recommendation cards, projected totals, swaps, kept-meal
   controls, and loading/error/empty states in the existing visual design.
5. **Logging feedback.** Connect review/logging and remaining-day updates,
   preserve source snapshots, prevent duplicates, and detect changed inputs.
6. **Verification and documentation.** Test planning behavior, run existing
   affected suites plus lint/build checks, review desktop/mobile interaction,
   and document setup, the endpoint, and final decisions.

## AI setup and limits

The documents leave the provider undecided. Keep one server adapter and choose
a model after checking structured-output quality, measured latency, and cost
on representative campus menus. This draft assumes no provider, model,
current price, or specific API.

Keep credentials on the server. Reuse account/session protections for paid AI
generation and rate-limit requests. Send only necessary planning information:
targets, restrictions/preferences, eligible foods, and free windows. The AI
does not need names, email addresses, passwords, event titles, or raw body
metrics.

Generate on explicit actions, reuse menus and unchanged saved plans, cap
request/candidate/output sizes, and use a bounded AI deadline with room for
fallback. Measure the entire request against the ten-second design goal,
including cold menu retrieval: the existing dining fetch can itself wait up
to ten seconds. Do not claim the total goal is met until benchmarked.

## Acceptance checks

- Every recommendation resolves to its exact menu date and service period.
  Invented AI IDs and unavailable items are rejected.
- Portions and known totals match food-log calculations. Unknown values stay
  unknown; planned foods do not inflate intake.
- Restrictions, uncertain labels, missing hours, brunch, schedule conflicts,
  and impossible windows produce explicit outcomes.
- Partial-day generation uses existing intake and current campus time.
- Swaps preserve kept meals. Logging changes intake exactly once. Plan
  updates affect the remaining day.
- Missing AI credentials, timeouts, invalid responses, and provider failures
  still allow a rule-based plan when eligible menu data exists.
- Missing/stale menus, insufficient profile data, changed inputs, and storage
  failures have clear states rather than false success.
- Switching accounts does not show the previous account's plan. Requests
  enforce validation, access controls, and rate limits without exposing keys.
- Test repeatable scenarios with saved menu fixtures. Separately benchmark a
  real provider and check the complete desktop/mobile flow.

## Later additions

Add account-owned MongoDB storage for profiles, schedules, logs, and plans as
a coordinated sync feature. Extend to published future dates, more integrated
dining halls, and optional user-approved non-dining foods afterward.

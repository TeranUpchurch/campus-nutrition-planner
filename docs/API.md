# API Contract

Base URL in development: `http://localhost:5000/api`
(the client calls the relative path `/api/...`, which Vite proxies — see `client/vite.config.js`)

Account endpoints are documented in [User accounts](ACCOUNTS.md#api), including signup, login, the current user, and logout. They use private session cookies; logout returns an empty 204 response. Account errors never include stack traces.

Other responses are JSON. Errors use the shape
`{ "message": string, "stack"?: string }`, where `stack` is only present in
development.

---

## GET /api/status

Health/connectivity probe used by the client starter page.

**Response 200**

```json
{ "message": "Hello from the Express Backend!" }
```

---

## GET /api/health

Reports process and database state.

**Response 200**

```json
{
  "status": "ok",
  "database": "connected",
  "uptime": 16.18,
  "environment": "development",
  "timestamp": "2026-09-27T16:16:08.675Z"
}
```

`status` is `"ok"` only when the Mongoose connection state is `connected`;
otherwise `"degraded"`. `database` is one of `disconnected`, `connected`,
`connecting`, `disconnecting`, `unknown`.

---

## GET /api/dining/schools

Lists the supported schools and their dining locations. IDs are `pacific`, `ut-austin`, `uc-davis`, `ucla`, and `harvard`.

## GET /api/dining/:schoolId?date=YYYY-MM-DD

Retrieves the published dining menu for a school and date. Omitting `date` uses today in the campus timezone (`America/Los_Angeles` for Pacific). Dates must be real calendar dates between yesterday and the next 14 days; the UI offers the dates linked by the dining provider.

The response contains:

- `school`: id and name.
- `cafe`: name, official source URL, weekly print-menu URL, and the source's current cafe status.
- `date`, `timezone`, `availableDates`: selected date and published date options.
- `hours.daily` and `hours.weekly`: meal-period names with source hours.
- `meals`: meal periods with service hours and stations. Each station contains menu items with name, description, prices, sizes, sub-station, labels, ingredients, and `nutrition` rows (`id`, `label`, `value`, `unit`). Values remain strings to preserve source precision and values such as `< 5`; missing values are omitted rather than replaced with zero.
- `otherCafes`: links to other official Pacific dining pages.
- `sourceUrl`, `fetchedAt`, `stale`: dated source URL, retrieval timestamp, and freshness indicator.

Each menu is cached in memory for five minutes, and concurrent requests share one source fetch. If an expired entry cannot refresh, the API returns that exact date's saved data with `stale: true` and retries after one minute. Without saved data, source failures return 502 with a useful message. Unsupported schools return 404; malformed dates and repeated `date` parameters return 400. Provider URLs are configured on the server; users cannot request arbitrary URLs.

## GET /api/dining/:schoolId/food?date=YYYY-MM-DD&meal=…&station=…&item=…

Returns the selected food with its official item-page details where available. Use the meal, station, and item IDs from the menu response. UCLA and Harvard items can include an official `detailUrl`. The server resolves that link from the menu and caches the details. Missing items return 404 and upstream failures return 502.

Public dining routes do not use MongoDB and remain available while database health is degraded.

## GET /

API index. Useful for a quick manual check with a browser or curl.

**Response 200**

```json
{
  "message": "API is running smoothly!",
  "endpoints": ["/api/status", "/api/health", "/api/dining/schools", "/api/dining/pacific"]
}
```

---

## Unmatched routes

Any request that matches no route returns:

**Response 404**

```json
{ "message": "Route not found: GET /api/nope" }
```

---

## Error status codes

The shared error middleware maps errors as follows:

| Condition                                | Status                         |
| ---------------------------------------- | ------------------------------ |
| `ApiError` thrown in a controller        | its `statusCode`               |
| Mongoose `ValidationError`               | 400                            |
| Mongoose `CastError` (bad ObjectId/type) | 400                            |
| Duplicate key (`err.code === 11000`)     | 409                            |
| Anything else                            | 500 (stack logged server-side) |

<!-- Document each new endpoint above as it is added. -->

## POST /api/plans/generate

Creates a remaining-day or future-day dining plan. See [Planner setup](PLANNER.md).

Body: `{ schoolId: "pacific", date: "YYYY-MM-DD", profile, events, logs, settings?, keptMeals?, useAI? }`.
The date must be between today and 14 days ahead in campus time. Future dates include all unlogged service periods; today excludes elapsed service. The profile uses the existing profile schema.
Schedule context contains `{ days, startTime, endTime }`; logs contain only
`{ id, date, meal, servings, nutrients }` for the requested date. Optional settings are
`{ duration: 25, buffer: 10 }`. Kept meals contain a published `periodId` and
`foods: [{ candidateId, servings }]`; IDs and quantities are checked against
the fresh menu, restrictions, and remaining service windows.

Requires JSON and `X-CNP-Request: 1`, with a matching Origin when present.
Menu-based generation is public and independent of MongoDB. `useAI: true`
requires a valid existing session when an AI key is configured. The client
never submits or receives provider keys. Requests are limited to 96 KB,
100 schedule events, 250 selected-date entries, and four kept meals.

Success: `200 { plan }`. Plans include source snapshots, dated menu signature,
goals, known intake, suggested meals with validated swap options, known
projected totals, planning settings, a context fingerprint, warnings, and
`mode: "claude" | "rules"`. AI failures produce a labeled rules fallback.
Meals include `timeSegments: [{ start, end }]` in campus wall-clock minutes,
`timingStatus: "available" | "split" | "short" | "conflict"`, and `timingConflict`.
Complete free slots are preferred, then free portions; overlapping time is
included only when no free portion exists, with a warning. An empty plan is
returned with an explanation when no eligible menu foods exist. Weekly UI
generation calls this endpoint once per remaining date and preserves partial results.
Recommended food does not become consumed intake until explicitly logged.

Status codes: 400 for invalid input, 401 for an invalid/missing AI session,
403 for unverifiable origins/headers, 413 for excessive input, 429 for rate
limits, 502/504 for unavailable/timed-out menus, and 503 for unavailable
account services. Unexpected failures return a generic 500 message.
Responses use `Cache-Control: no-store`; provider bodies, keys, and stacks
are never returned. See PLANNER.md for process-local operating limits.

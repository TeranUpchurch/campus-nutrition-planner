# API Contract

Base URL in development: `http://localhost:5000/api`
(the client calls the relative path `/api/...`, which Vite proxies — see `client/vite.config.js`)

Account endpoints are documented in [User accounts](ACCOUNTS.md#api): signup, login, the current user, logout, `POST /api/auth/logout-everywhere` (ends every session of the account), `POST /api/auth/password` (`{ currentPassword, newPassword }`, ends the other sessions) and `POST /api/auth/delete-account` (`{ password }`, deletes the account, its sessions and its synced data). They use private session cookies; logout, logout-everywhere and delete-account return an empty 204 response. Account errors never include stack traces.

Other responses are JSON. Errors use the shape
`{ "message": string, "stack"?: string }`, where `stack` is only present in
development.

Every response carries an `X-Request-Id` header (a well-formed id from Netlify or Render is reused; one sent by the client is ignored). Quote it when reporting a problem; it matches the server's log line. See [Security operations](SECURITY.md).

---

## GET /api/status

Health/connectivity probe used by the client starter page.

**Response 200**

```json
{ "message": "Hello from the Express Backend!" }
```

---

## GET /api/health

Reports database state, for uptime monitors. It is public, so it deliberately
does not expose process uptime or the environment name.

**Response 200**

```json
{
  "status": "ok",
  "database": "connected"
}
```

`status` is `"ok"` only when the Mongoose connection state is `connected`;
otherwise `"degraded"`. `database` is one of `disconnected`, `connected`,
`connecting`, `disconnecting`, `unknown`.

---

## GET /api/dining/schools

Lists the supported schools and their dining locations. There are 27; the ids and names are in `shared/diningSchools.js`.

## GET /api/dining/:schoolId?date=YYYY-MM-DD

Retrieves the published dining menu for a school and date. Omitting `date` uses today in the school's timezone. Dates must be real calendar dates between yesterday and the next 14 days; the UI offers the dates linked by the dining provider.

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

Returns the selected food with its official item-page details where available. Use the meal, station, and item IDs from the menu response. UCLA, Harvard, Purdue, Maryland, UC San Diego and Brown items can include an official `detailUrl`. The server resolves that link from the menu and caches the details. Missing items return 404 and upstream failures return 502.

Public dining routes do not use MongoDB and remain available while database health is degraded.

`/api/dining/*` and `/api/common-foods` allow 120 requests per minute per client IP (429 with `Retry-After` beyond that). The menu cache holds up to 512 school/date entries (least recently used are dropped first), and a separate cache keeps up to 128 fetched source pages, and upstream failures and empty menus are logged with school and date.

## GET /api/common-foods?q=…

Searches the built-in catalog of common foods (`server/src/data/commonFoods.ndjson`).
An empty `q` returns a short featured list. Returns `{ foods, more }`: up to 24
foods, each with `id`, `name`, `portions` (`label`, `grams`) and `nutrients` per
100 g; `more` is true when more matched. `q` over 100 characters is a 400.
Cached for five minutes (`Cache-Control: public, max-age=300`).

## GET /api/barcode/:code

Looks up a packaged food on Open Food Facts; the server makes the request, so
browsers never contact a third party. `code` is 8, 12, 13 or 14 digits (400
otherwise). Returns `{ food: { barcode, name, serving, ingredients, nutrients, url } }`,
404 when Open Food Facts has no product with nutrition facts, and 503 when the
lookup fails. 20 requests a minute per address; answers are cached on the
server and sent with `Cache-Control: private, max-age=3600`.

## GET /api/food-estimate and POST /api/food-estimate

`GET` returns `{ "enabled": true | false }`: whether AI estimates are on (an AI
key is set and `AI_LOG_DAILY_LIMIT` is above 0).

`POST` with `{ "text": "a turkey sandwich and an apple" }` (1 to 300
characters, body up to 4 KB) returns AI estimates for the foods described:
`{ foods: [{ name, serving, nutrients: { calories, protein, carbs, fat } }] }`,
at most 8. Only the text is sent to the AI; it is never logged. Signed-in
students only (401), with `X-CNP-Request: 1` (403 without). Limits: 20 requests
a minute per address, 10 estimates an hour per account, and the server's daily
cap (429 beyond any of them). 503 when estimates are off, the AI fails, or accounts are
unavailable; 415 for an unreadable charset. Responses use
`Cache-Control: no-store`.

## GET /

A quick manual check with a browser or curl that the API is up. It does not list endpoints; this document does.

**Response 200**

```json
{ "message": "API is running." }
```

---

## Unmatched routes

Any request that matches no route returns:

**Response 404**

```json
{ "message": "This API route does not exist." }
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
403 for unverifiable origins/headers, 413 for excessive input, 415 for an
unreadable charset, 429 for rate
limits, 502/504 for unavailable/timed-out menus, and 503 for unavailable
account services. Unexpected failures return a generic 500 message.
Responses use `Cache-Control: no-store`; provider bodies, keys, and stacks
are never returned. See PLANNER.md for process-local operating limits.

## GET /api/plans/status

`{ "ai": true | false }`: whether AI plans are switched on (the server has an
AI key). Public, with `Cache-Control: no-store`. When `ai` is false,
`useAI: true` still returns a labeled menu-based plan.

## Device sync: `/api/sync` (plan task D2)

Off unless the server's `SYNC_ENABLED` is `true`. When it's off, every route
except `/status` answers 404. The design is in `docs/SYNC_DESIGN.md`.

Every route except `/status`:

- needs a session (otherwise 401);
- only ever reads or changes the session's own account;
- answers with `Cache-Control: no-store`.

Writes need `X-CNP-Request: 1` and a JSON body, as everywhere else. A DELETE
sends `{}`.

### GET /api/sync/status

`{ "enabled": true | false }`. Anyone may ask.

### GET /api/sync?after=<seq>

The account's records that changed after `seq` (start at 0), oldest first, at
most 500 per page:

```json
{
  "records": [
    {
      "kind": "water",
      "recordId": "2026-12-08",
      "data": 3,
      "changedAt": "2026-12-08T17:00:00.000Z",
      "seq": 12
    }
  ],
  "cursor": 12,
  "more": false
}
```

- `data: null` means the entry was deleted.
- Pass `cursor` as the next `after`, and repeat while `more` is true.
- Dated entries older than 90 days are removed from the server copy when
  pulled.
- Clients should also pull from 0 once a day. Two pushes that commit at
  nearly the same moment could otherwise slip past a cursor; records are
  idempotent, so pulling again is harmless.

### POST /api/sync

`{ "changes": [{ kind, recordId, data, changedAt }] }`, 1 to 200 changes of up
to 1 MB in total. Each change gets its own result, in order:

| Result       | Meaning                                                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `accepted`   | Stored. Has `seq` and the stored `changedAt`.                                                                           |
| `kept-newer` | A newer edit is stored (ties go to the stored one). Has `record`, the kept version.                                     |
| `refused`    | Has a `reason`: `kind`, `id`, `invalid`, `too-large` (over 64 KB), `too-old` (over 90 days) or `full` (20,000 entries). |

- **Kinds:** `profile` (id `profile`), `scheduleEvent`, `savedFood`, `food`,
  `exercise` (id = the entry's id), `water`, `note`, `weight` (id = the date),
  and `weightUnit` (id `unit`).
- **Validation:** data is checked by the same readers the browser uses for its
  own storage (`shared/syncRecords.js`).
- **Clock clamp:** `changedAt` is capped at server time plus 5 minutes.

### DELETE /api/sync

Removes the account's whole server copy (204). Entries in browsers stay.

Rate limits: 240 requests a minute per address, and 120 a minute per account.

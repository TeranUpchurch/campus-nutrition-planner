# Device sync design (plan task D1)

Status: **built and on.** Approved by the owner on 2026-12-08 (section 9);
the server (D2), the client sync layer (D3) and guest import (D4) are built,
and `SYNC_ENABLED` is on in production since 2026-12-16. The routes are
documented in `docs/API.md`. Sections 1 to 5 are the design; where the build
differs, the "as built" notes and `shared/syncRecords.js` win.

## 1. Goal

A signed-in student sees the same entries on their phone and their laptop.
Before sync, every entry lived only in the browser that saved it (`localStorage`,
keyed per account as `cnp.<thing>.v1.user.<id>`).

**Not goals:**

- real-time collaboration;
- sharing data between accounts;
- syncing guests (they have no account);
- syncing device settings (theme, chosen school).

## 2. Principles

1. **Local first.** Every write lands in `localStorage` first, exactly as now. The
   page never waits on the network to save, and works offline.
2. **No change to existing local formats or keys** (standing rule). Sync
   bookkeeping lives in one new key (section 6), which needs owner approval.
3. **On, visible, reversible** (owner decision, section 9). Sync is on for
   every signed-in account. The student can see when it last synced, and can
   delete the server copy at any time.
4. **Never lose an entry silently.** Conflicts resolve per entry, not per day or
   per file, and deletes are recorded (tombstones) so they spread too.
5. **The server validates everything** with the same shared normalizers the client
   uses (`shared/foodLog.js`, `shared/profile.js`, ...).

## 3. What syncs

As built (`shared/syncRecords.js`):

| Local key (`.user.<id>`)               | Record kind     | Record id                             |
| -------------------------------------- | --------------- | ------------------------------------- |
| `cnp.profile.v1`                       | `profile`       | `profile` (one per account)           |
| `cnp.schedule.v1`                      | `scheduleEvent` | the event's id (one record per event) |
| `cnp.foodLog.v1`                       | `food`          | the entry's existing `id`             |
| `cnp.savedFoods.v1`                    | `savedFood`     | the saved food's id                   |
| `cnp.water.v1`                         | `water`         | the date (`YYYY-MM-DD`)               |
| `cnp.notes.v1`                         | `note`          | the date                              |
| `cnp.weight.v1` (each day)             | `weight`        | the date                              |
| `cnp.weight.v1` (the chosen unit)      | `weightUnit`    | `unit` (one per account)              |
| `cnp.exercise.v1`                      | `exercise`      | the entry id                          |
| `cnp.plan.v1...date.<day>` (and `.ai`) | not synced      | plans are regenerated from the rest   |

Entries without an id (older food entries saved before ids existed) get one on
first sync. The id is assigned in the sync bookkeeping key, not written back
into the entry, so the local format stays unchanged.

## 4. Server model

Two MongoDB collections (`server/src/models/`). `SyncRecord`:

```
{ user: ObjectId, kind: String, recordId: String,
  day: String,                  // the entry's date for dated kinds, '' otherwise
  data: Object | null,          // null = deleted (tombstone)
  changedAt: Date,              // the student's device time, clamped (see 5)
  seq: Number,                  // per-user, increasing; the pull cursor
  deletedAt: Date | null }      // set on deletion, for the TTL index
unique index: { user, kind, recordId }
indexes: { user, seq }, { user, day }, { deletedAt } (TTL)
```

`SyncCounter` holds `{ user, seq }`, the last `seq` handed out per account. It
is kept when the server copy is deleted, so other devices' cursors stay valid.

- **Why one collection:** one set of routes, one rate limit and one deletion
  path. Validation still differs per `kind`.
- **Limits:** at most 64 KB per record and 20,000 records per account. A full year
  of daily logging is about 3,000 records.
- **Tombstones** older than 90 days are removed by a TTL index.
- **Account deletion** removes every `SyncRecord` and the `SyncCounter` of the
  user, and sweeps again after the user is gone, so a push from another device
  in the meantime leaves nothing behind.

## 5. API

All routes except `GET /api/sync/status` (public, `{ enabled }`) need a
session and go through `requireTrustedWrite` (writes) and their own rate limit.

- `GET /api/sync?after=<seq>` returns
  `{ records: [...], cursor, more }`, at most 500 records per page.
- `POST /api/sync` with `{ changes: [{ kind, recordId, data, changedAt }] }`, at
  most 200 changes per request. It returns `{ results }`, one per change in
  order: `accepted` (with `seq` and `changedAt`), `kept-newer` (with the stored
  `record`) or `refused` (with a `reason`).
- `DELETE /api/sync` removes the account's whole server copy. Local entries
  stay.

**Conflict rule: last write wins, per record.** The record with the later
`changedAt` wins, and a tie goes to the server copy. The server clamps
`changedAt` to at most its own clock plus 5 minutes, so a device whose clock is
set to next year cannot win every conflict forever.

This means two devices editing **the same** entry offline keep only the later
edit. Different entries never conflict: two phones logging lunch on the same day
both keep their food.

## 6. Client sync layer (D3)

- **New local key, needs approval:** `cnp.sync.v1.user.<id>`. It holds
  `{ cursor, lastSyncedAt, known: { "<kind>:<recordId>": "<hash>" } }`.
- **Push:** after each save, the hooks already call `saveWithRoom`. A sync module
  watches those keys (the same `storage` event pattern), compares each record's
  hash to `known`, and queues the changed ones. It pushes after 3 seconds of
  quiet, on page hide, and on reconnecting.
- **Pull:** on sign-in, when returning to the tab (at most once a minute, the
  existing `onPageReturn`), and after a push. Pulled records are merged into the
  local keys using the shared normalizers.
- **Multi-tab:** one tab at a time does the network work (Web Locks API, with a
  `BroadcastChannel` fallback). Other tabs pick up changes through the existing
  `storage` events.
- **Visible state:** Profile → Account shows "Synced 2 minutes ago", "Waiting for
  connection" or "Sync paused: storage full", with a "Sync now" button.
  - Failures never block saving.

- **As built (D3):**
  - Entries already in the browser when an account first syncs are sent as
    "oldest possible", so any copy the account already holds wins. For two
    devices that both have entries for the same day before they ever synced,
    water cups, the day's note and the day's weight keep the account's value;
    food, exercise, saved foods and schedule entries all merge (they have their
    own ids).
  - Sync bookkeeping (`cnp.sync.v1.user.<id>`) holds a short fingerprint of each
    synced record, so only real changes are sent.
  - Pulled records are never written over stored text that does not read.
  - Signing out first waits for a sync in progress and sends the changes still
    waiting (no pull), then stops syncing until the sign-out ends: a request
    sent as the session ends would be refused. With "Also remove my entries",
    the sign-out stops, still signed in, if the account has not received
    everything, so removing never loses an entry. Deleting the account only
    waits for a sync in progress.

## 7. Guest data import (D4)

- **When it appears:** after sign-in, if the browser holds guest entries (keys
  without `.user.`) and the student hasn't answered before, a card asks:
  > "This browser has entries from before you signed in. Add them to your
  > account?" [Add them] [Not now] [Don't ask again]
- **Add them:** merges guest records into the account's local keys, with new ids
  on any collision, and syncs them. The guest keys are kept until the merge has
  synced, then removed.
- **"Don't ask again":** stored inside the new sync key, so no extra key is
  needed.
- **Export and delete:** "Download my data" adds the server copy. A new "Delete my
  synced data" button calls `DELETE /api/sync`.

- **As built (D4):** the card appears only while sync is on. "Not now" waits a
  week. Merging appends list entries (a clashing id gets a new id), fills days
  the account has no value for, keeps both notes when a day has two, and keeps
  the account's profile. "Delete my synced data" deletes the server copy and
  this browser's copy; other devices keep theirs and send only new changes.

## 8. Privacy, security and operations

- **Sensitivity:** the server will hold food, weight and exercise history, which
  is personal health-related data.
  - The Privacy page needs updating before launch; it is under legal review.
  - Sync is on for every account (section 9), so the Privacy page had to
    describe it before `SYNC_ENABLED` was turned on.
- **Isolation:** each request only ever sees the session's own user. Tests cover
  one account trying to read or overwrite another's records.
- **Storage cost:** about 1 KB per record. 1,000 active students at 3,000 records
  each is about 3 GB.
  - That is above the free MongoDB Atlas tier (512 MB). See question 4.
- **Kill switch:** a code default `SYNC_ENABLED=false`. The owner turns it on with
  a Render environment variable (the agent won't change hosting settings).

## 9. Owner decisions (2026-12-08)

1. **Sync is on for every signed-in account**, not opt-in. The "opt-in"
   principle in section 2 is replaced. Students can still see the sync status
   and delete the server copy.
2. **The new local key `cnp.sync.v1.user.<id>` is approved.**
3. **Last write wins per entry**, as in section 5.
4. **Free database tier with a 90-day history cap.** Dated entries older than
   90 days don't sync, and the server removes them. They stay in the browser.
5. **Meal plans don't sync.**
6. **No notice on first sync.** Because entries reach the server without the
   student doing anything, **the Privacy page must describe sync before
   `SYNC_ENABLED` is turned on** (it is under legal review).

## 10. Build order and tests

- **D2:** model, routes, validation, limits. Tests:
  - server tests on the memory store;
  - an isolation test between two accounts;
  - an e2e test on the in-memory MongoDB.
- **D3:** sync module. Tests:
  - unit tests for merge and hashing;
  - e2e with two browser contexts, where one logs food and the other sees it;
  - offline then online;
  - a clock-skew case.
- **D4:** import card, export and delete. Tests:
  - e2e for guest import, "Not now" and "Don't ask again";
  - deleting the server copy.

Each step is its own PR, behind the kill switch until D4 is merged.

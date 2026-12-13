// Device sync in the browser (plan task D3, docs/SYNC_DESIGN.md): pure functions
// over a Storage-like object, so they can be tested without a browser. The
// network and timing live in components/SyncProvider.jsx.
//
// Local formats and keys are never changed: entries stay exactly where the app
// keeps them. Bookkeeping lives in one approved key, cnp.sync.v1.user.<id>.
import { accountStorageKey } from './accountStorage.js'
import { EXERCISE_STORAGE_KEY, readExercise } from '../../../shared/exercise.js'
import { FOOD_LOG_STORAGE_KEY, readFoodLog } from '../../../shared/foodLog.js'
import { NOTES_STORAGE_KEY, readNotes } from '../../../shared/notes.js'
import { PROFILE_STORAGE_KEY } from '../../../shared/profile.js'
import { SAVED_FOODS_STORAGE_KEY, readSavedFoods } from '../../../shared/savedFoods.js'
import {
  SCHEDULE_STORAGE_KEY,
  normalizeScheduleEvent,
  validateScheduleEvent,
} from '../../../shared/schedule.js'
import { checkSyncRecord, oldestSyncedDay } from '../../../shared/syncRecords.js'
import { WATER_STORAGE_KEY, readWater } from '../../../shared/water.js'
import { WEIGHT_STORAGE_KEY, readWeight } from '../../../shared/weight.js'
import { newId } from '../utils/id.js'

export const SYNC_STORAGE_KEY = 'cnp.sync.v1'
/** Entries never synced go up as "oldest possible": any copy already stored wins. */
export const NEVER_SYNCED = '1970-01-01T00:00:00.000Z'

const parse = (raw) => {
  try {
    return raw ? JSON.parse(raw) : null
  } catch {
    return undefined
  }
}

function readSchedule(raw) {
  const parsed = parse(raw)
  if (parsed === null) return { events: [], storageWarning: '' }
  if (!Array.isArray(parsed)) return { events: [], storageWarning: 'unreadable' }
  const events = parsed
    .map(normalizeScheduleEvent)
    .filter((event) => event.id && !Object.keys(validateScheduleEvent(event)).length)
  return { events, storageWarning: events.length === parsed.length ? '' : 'partly unreadable' }
}

/**
 * Where each kind lives. `records(raw)` lists [recordId, data] pairs and says
 * whether the stored value read cleanly (`complete`); deletions are only sent
 * for a key that read cleanly, so damaged storage never deletes the server copy.
 * `apply(raw, recordId, data)` returns the new stored value (null removes the key).
 */
const AREAS = [
  {
    base: FOOD_LOG_STORAGE_KEY,
    kinds: ['food'],
    shape: 'list',
    records(raw) {
      const { entries, storageWarning } = readFoodLog(raw)
      return { list: entries.map((entry) => ['food', entry.id, entry]), complete: !storageWarning }
    },
    apply: (raw, kind, id, data) => withListItem(raw, id, data),
  },
  {
    base: EXERCISE_STORAGE_KEY,
    kinds: ['exercise'],
    shape: 'list',
    records(raw) {
      const { items, storageWarning } = readExercise(raw)
      return { list: items.map((item) => ['exercise', item.id, item]), complete: !storageWarning }
    },
    apply: (raw, kind, id, data) => withListItem(raw, id, data),
  },
  {
    base: SAVED_FOODS_STORAGE_KEY,
    kinds: ['savedFood'],
    shape: 'list',
    records(raw) {
      const { items, storageWarning } = readSavedFoods(raw)
      return { list: items.map((item) => ['savedFood', item.id, item]), complete: !storageWarning }
    },
    apply: (raw, kind, id, data) => withListItem(raw, id, data),
  },
  {
    base: SCHEDULE_STORAGE_KEY,
    kinds: ['scheduleEvent'],
    shape: 'list',
    records(raw) {
      const { events, storageWarning } = readSchedule(raw)
      return {
        list: events.map((event) => ['scheduleEvent', event.id, event]),
        complete: !storageWarning,
      }
    },
    apply: (raw, kind, id, data) => withListItem(raw, id, data),
  },
  {
    base: WATER_STORAGE_KEY,
    kinds: ['water'],
    shape: 'map',
    records(raw) {
      const { days, storageWarning } = readWater(raw)
      return {
        list: Object.entries(days).map(([date, cups]) => ['water', date, cups]),
        complete: !storageWarning,
      }
    },
    apply: (raw, kind, id, data) => withMapValue(raw, id, data),
  },
  {
    base: NOTES_STORAGE_KEY,
    kinds: ['note'],
    shape: 'map',
    records(raw) {
      const { notes, storageWarning } = readNotes(raw)
      return {
        list: Object.entries(notes).map(([date, text]) => ['note', date, text]),
        complete: !storageWarning,
      }
    },
    apply: (raw, kind, id, data) => withMapValue(raw, id, data),
  },
  {
    base: WEIGHT_STORAGE_KEY,
    kinds: ['weight', 'weightUnit'],
    shape: 'map',
    records(raw) {
      const { days, unit, storageWarning } = readWeight(raw)
      const list = Object.entries(days).map(([date, kg]) => ['weight', date, kg])
      if (raw) list.push(['weightUnit', 'unit', unit])
      return { list, complete: !storageWarning }
    },
    apply(raw, kind, id, data) {
      const parsed = parse(raw)
      const value = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
      const days = value.days && typeof value.days === 'object' ? { ...value.days } : {}
      // The unit is a setting: removing it on another device keeps this one's.
      if (kind === 'weightUnit')
        return JSON.stringify({ ...value, unit: data ?? value.unit ?? 'kg', days })
      if (data === null) delete days[id]
      else days[id] = data
      return JSON.stringify({ unit: value.unit ?? 'kg', ...value, days })
    },
  },
  {
    base: PROFILE_STORAGE_KEY,
    kinds: ['profile'],
    shape: 'map',
    records(raw) {
      const parsed = parse(raw)
      if (parsed === null) return { list: [], complete: true }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
        return { list: [], complete: false }
      return { list: [['profile', 'profile', parsed]], complete: true }
    },
    apply: (raw, kind, id, data) => (data === null ? null : JSON.stringify(data)),
  },
]

/** True when the stored value is missing or has the shape the area expects. */
function shapeOk(area, raw) {
  const parsed = parse(raw)
  if (parsed === null) return true
  if (parsed === undefined || typeof parsed !== 'object') return false
  return area.shape === 'list' ? Array.isArray(parsed) : !Array.isArray(parsed)
}

const AREA_BY_KIND = Object.fromEntries(
  AREAS.flatMap((area) => area.kinds.map((kind) => [kind, area])),
)

function withListItem(raw, id, data) {
  const parsed = parse(raw)
  const list = Array.isArray(parsed) ? parsed : []
  const at = list.findIndex((item) => item?.id === id)
  const next = [...list]
  if (data === null) {
    if (at >= 0) next.splice(at, 1)
  } else if (at >= 0) next[at] = data
  else next.push(data)
  return JSON.stringify(next)
}

function withMapValue(raw, id, data) {
  const parsed = parse(raw)
  const map = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? { ...parsed } : {}
  if (data === null) delete map[id]
  else map[id] = data
  return JSON.stringify(map)
}

/** A short fingerprint of a value; object keys are sorted so order never matters. */
export function fingerprint(value) {
  const text = stableJson(value)
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return `${(hash >>> 0).toString(36)}.${text.length.toString(36)}`
}

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`
  if (value && typeof value === 'object')
    return `{${Object.keys(value)
      .sort()
      .filter((key) => value[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`)
      .join(',')}}`
  return JSON.stringify(value) ?? 'null'
}

const recordKey = (kind, recordId) => `${kind}:${recordId}`

/** The account's sync bookkeeping (empty when missing or unreadable). */
export function readSyncState(storage, userId) {
  const parsed = parse(storage.getItem(accountStorageKey(SYNC_STORAGE_KEY, userId)))
  const valid = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
  return {
    cursor: valid && Number.isSafeInteger(parsed.cursor) ? parsed.cursor : 0,
    lastSyncedAt: valid && typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : '',
    lastFullPullAt: valid && typeof parsed.lastFullPullAt === 'string' ? parsed.lastFullPullAt : '',
    known: valid && parsed.known && typeof parsed.known === 'object' ? parsed.known : {},
    pending: valid && parsed.pending && typeof parsed.pending === 'object' ? parsed.pending : {},
    // Guest entries card (plan task D4): 'never', a snooze date, or guest keys
    // to remove once the merged entries have synced.
    guestImport:
      valid && parsed.guestImport && typeof parsed.guestImport === 'object'
        ? parsed.guestImport
        : {},
  }
}

export function writeSyncState(storage, userId, state) {
  storage.setItem(accountStorageKey(SYNC_STORAGE_KEY, userId), JSON.stringify(state))
}

/** Valid local records of the areas (all when `bases` is omitted), within the history cap. */
function localRecords(storage, userId, today, bases) {
  const records = new Map()
  const incomplete = new Set()
  for (const area of AREAS) {
    if (bases && !bases.includes(area.base)) continue
    const { list, complete } = area.records(storage.getItem(accountStorageKey(area.base, userId)))
    if (!complete) area.kinds.forEach((kind) => incomplete.add(kind))
    for (const [kind, recordId, data] of list) {
      const checked = checkSyncRecord(kind, recordId, data, { today })
      if (checked.error) continue
      records.set(recordKey(kind, recordId), {
        kind,
        recordId,
        data: checked.data,
        day: checked.day,
      })
    }
  }
  return { records, incomplete }
}

/**
 * Notes which records changed since the last sync, stamping each with `now` as
 * its edit time (the moment the save was announced). Only the areas in `bases`
 * are compared; omit it to compare everything. Updates `state` when given (a
 * sync run calls this after every network wait, so an edit made meanwhile is
 * never overwritten by a pulled copy); otherwise reads it. Returns the state.
 */
export function markChanges(storage, userId, { today, now, bases, state: given } = {}) {
  const state = given ?? readSyncState(storage, userId)
  const { records, incomplete } = localRecords(storage, userId, today, bases)
  const oldest = oldestSyncedDay(today)
  const kinds = new Set(
    (bases ? AREAS.filter((area) => bases.includes(area.base)) : AREAS).flatMap(
      (area) => area.kinds,
    ),
  )
  for (const [key, record] of records) {
    const known = state.known[key]
    if (known?.[0] === fingerprint(record.data)) {
      delete state.pending[key]
      continue
    }
    // Never synced: any stored copy is newer than this one.
    state.pending[key] ??= known ? now : NEVER_SYNCED
  }
  for (const [key, known] of Object.entries(state.known)) {
    const kind = key.slice(0, key.indexOf(':'))
    if (!kinds.has(kind) || records.has(key)) continue
    if (known[1] && known[1] < oldest) {
      // Aged past the history cap: forget it, never delete it.
      delete state.known[key]
      delete state.pending[key]
    } else if (!incomplete.has(kind)) state.pending[key] ??= now
  }
  return state
}

/** The changes to send: each pending record's current data (null = deleted). */
export function pendingChanges(storage, userId, state, { today }) {
  const { records, incomplete } = localRecords(storage, userId, today)
  const changes = []
  for (const [key, changedAt] of Object.entries(state.pending)) {
    const at = key.indexOf(':')
    const kind = key.slice(0, at)
    const recordId = key.slice(at + 1)
    const data = records.get(key)?.data ?? null
    // A missing entry in storage that did not read cleanly is not a deletion.
    if (data === null && incomplete.has(kind)) continue
    changes.push({ kind, recordId, data, changedAt })
  }
  return changes
}

/**
 * Writes one record from the server into local storage, unless a newer local
 * edit is waiting to be sent. Returns the storage key it changed, or ''.
 */
export function applyRecord(storage, userId, state, record, { today }) {
  const key = recordKey(record.kind, record.recordId)
  const area = AREA_BY_KIND[record.kind]
  if (!area) return ''
  const waiting = state.pending[key]
  if (waiting && waiting > record.changedAt) return ''
  const checked = checkSyncRecord(record.kind, record.recordId, record.data, { today })
  if (checked.error) return ''
  const storageKey = accountStorageKey(area.base, userId)
  const raw = storage.getItem(storageKey)
  // Never write over stored text that does not read: it may still be recovered.
  if (!shapeOk(area, raw)) return ''
  const next = area.apply(raw, record.kind, record.recordId, checked.data)
  if (next === null) storage.removeItem(storageKey)
  else if (next !== raw) storage.setItem(storageKey, next)
  delete state.pending[key]
  if (checked.data === null) delete state.known[key]
  else state.known[key] = [fingerprint(checked.data), checked.day]
  return next === raw ? '' : storageKey
}

/** Records a change the server accepted. */
export function confirmChange(state, change, { today }) {
  const key = recordKey(change.kind, change.recordId)
  if (state.pending[key] === change.changedAt) delete state.pending[key]
  if (change.data === null) delete state.known[key]
  else {
    const { day = '' } = checkSyncRecord(change.kind, change.recordId, change.data, { today })
    state.known[key] = [fingerprint(change.data), day]
  }
}

/** Every storage key sync reads or writes for an account. */
export function syncedStorageKeys(userId) {
  return AREAS.map((area) => accountStorageKey(area.base, userId))
}

/** The base key of an account storage key, or '' when sync does not cover it. */
export function syncedBase(storageKey, userId) {
  return AREAS.find((area) => accountStorageKey(area.base, userId) === storageKey)?.base ?? ''
}

// Guest entries (plan task D4): entries saved in this browser before signing in
// live in the unprefixed keys. Adding them to the account never overwrites
// anything the account already has.

const SNOOZE_DAYS = 7

/** The guest keys that hold entries sync covers, with how many entries each has. */
export function guestEntryCount(storage, today) {
  let count = 0
  for (const area of AREAS) {
    const raw = storage.getItem(area.base)
    if (!raw) continue
    const { list } = area.records(raw)
    count += list.filter(([kind, recordId, data]) => {
      if (kind === 'weightUnit') return false
      return !checkSyncRecord(kind, recordId, data, { today }).error
    }).length
  }
  return count
}

/** True when the card should ask about guest entries now. */
export function shouldAskAboutGuest(storage, userId, { today, now }) {
  const { guestImport } = readSyncState(storage, userId)
  if (guestImport.never || guestImport.removeAfterSync) return false
  if (guestImport.snoozedUntil && guestImport.snoozedUntil > now) return false
  return guestEntryCount(storage, today) > 0
}

export function answerGuest(storage, userId, answer, { now }) {
  const state = readSyncState(storage, userId)
  if (answer === 'never') state.guestImport = { never: true }
  else {
    const until = new Date(new Date(now).getTime() + SNOOZE_DAYS * 86400000)
    state.guestImport = { snoozedUntil: until.toISOString() }
  }
  writeSyncState(storage, userId, state)
}

function mergeList(accountRaw, guestRaw) {
  const account = Array.isArray(parse(accountRaw)) ? parse(accountRaw) : []
  const guest = Array.isArray(parse(guestRaw)) ? parse(guestRaw) : []
  const byId = new Map(account.map((item) => [item?.id, item]))
  const merged = [...account]
  for (const item of guest) {
    if (!item || typeof item !== 'object') continue
    const same = byId.get(item.id)
    if (same && fingerprint(same) === fingerprint(item)) continue
    merged.push(same ? { ...item, id: newId() } : item)
  }
  return merged
}

function mergeMap(account, guest, combine) {
  const merged = { ...account }
  for (const [key, value] of Object.entries(guest)) {
    if (!(key in merged)) merged[key] = value
    else if (combine) merged[key] = combine(merged[key], value)
  }
  return merged
}

const asMap = (raw) => {
  const parsed = parse(raw)
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
}

/**
 * Adds this browser's guest entries to the account's keys: list entries are
 * appended (a clashing id gets a new one), days the account has no value for
 * are filled, two different notes for one day are both kept, and the guest
 * profile is used only when the account has none. Returns the keys changed.
 * The guest keys are removed later, once the entries have synced.
 */
export function addGuestEntries(storage, userId, { today, now }) {
  const changed = []
  const merged = []
  for (const area of AREAS) {
    const guestRaw = storage.getItem(area.base)
    if (!guestRaw || !shapeOk(area, guestRaw)) continue
    const key = accountStorageKey(area.base, userId)
    const accountRaw = storage.getItem(key)
    if (!shapeOk(area, accountRaw)) continue
    let next
    if (area.shape === 'list') next = mergeList(accountRaw, guestRaw)
    else if (area.base === PROFILE_STORAGE_KEY) {
      if (accountRaw) {
        merged.push(area.base)
        continue
      }
      next = asMap(guestRaw)
    } else if (area.base === WEIGHT_STORAGE_KEY) {
      const account = asMap(accountRaw)
      const guest = asMap(guestRaw)
      next = {
        ...guest,
        ...account,
        days: mergeMap(asMap(JSON.stringify(account.days)), asMap(JSON.stringify(guest.days))),
      }
    } else if (area.base === NOTES_STORAGE_KEY) {
      next = mergeMap(asMap(accountRaw), asMap(guestRaw), (mine, theirs) =>
        mine === theirs ? mine : `${mine}\n\n${theirs}`,
      )
    } else next = mergeMap(asMap(accountRaw), asMap(guestRaw))
    merged.push(area.base)
    const text = JSON.stringify(next)
    if (text === accountRaw) continue
    storage.setItem(key, text)
    changed.push(key)
  }
  // Marked as changed now, so the guest keys wait until these have synced.
  const state = markChanges(storage, userId, { today, now })
  // Only keys that were merged are removed later; unreadable ones are left alone.
  state.guestImport = { removeAfterSync: true, keys: merged }
  writeSyncState(storage, userId, state)
  return changed
}

/**
 * After a sync run with nothing left to send, removes the guest keys whose
 * entries were added to the account. Returns the keys removed.
 */
export function finishGuestImport(storage, userId) {
  const state = readSyncState(storage, userId)
  if (!state.guestImport.removeAfterSync || Object.keys(state.pending).length) return []
  const merged = Array.isArray(state.guestImport.keys) ? state.guestImport.keys : []
  const removed = AREAS.map((area) => area.base).filter(
    (key) => merged.includes(key) && storage.getItem(key) !== null,
  )
  for (const key of removed) storage.removeItem(key)
  state.guestImport = { never: true }
  writeSyncState(storage, userId, state)
  return removed
}

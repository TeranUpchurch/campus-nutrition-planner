/**
 * Device sync records (plan tasks D1-D4, docs/SYNC_DESIGN.md). Each synced
 * thing is one record: a `kind`, a `recordId` (the entry's id, or the date for
 * per-day values) and its `data`. The browser and the server validate a record
 * with the same readers the browser already uses for its own storage, so a
 * record the server accepts is one the browser can always load.
 *
 * Pure functions, no storage access.
 */
import { readFoodLog, validLogDate } from './foodLog.js'
import { readExercise } from './exercise.js'
import { readNotes } from './notes.js'
import { readStoredProfile } from './profile.js'
import { readSavedFoods } from './savedFoods.js'
import { normalizeScheduleEvent, validateScheduleEvent } from './schedule.js'
import { readWater } from './water.js'
import { WEIGHT_UNIT_OPTIONS, readWeight } from './weight.js'

/** Owner decision 2026-12-08: only the last 90 days of dated entries sync. */
export const SYNC_HISTORY_DAYS = 90
/** Largest stored `data` of one record, as JSON characters. */
export const SYNC_RECORD_MAX_CHARS = 64 * 1024
/** Most live (not deleted) records one account may hold. */
export const SYNC_RECORDS_PER_ACCOUNT = 20000

const ID = /^[A-Za-z0-9_.:-]{1,100}$/

/** The first day that still syncs when `today` is YYYY-MM-DD. */
export function oldestSyncedDay(today, days = SYNC_HISTORY_DAYS) {
  const date = new Date(`${today}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() - (days - 1))
  return date.toISOString().slice(0, 10)
}

const one = (items) => (items.length === 1 ? items[0] : null)

/**
 * Each kind: `dated` kinds are capped to the sync history; `read` returns the
 * normalized data for (recordId, data), or null when it is not valid.
 */
const KINDS = {
  profile: {
    singleton: 'profile',
    read: (id, data) =>
      data && typeof data === 'object' && !Array.isArray(data)
        ? readStoredProfile(JSON.stringify(data))
        : null,
  },
  scheduleEvent: {
    read(id, data) {
      if (!data || typeof data !== 'object' || data.id !== id) return null
      const event = normalizeScheduleEvent(data)
      return Object.keys(validateScheduleEvent(event)).length ? null : event
    },
  },
  savedFood: {
    read: (id, data) =>
      data?.id === id ? one(readSavedFoods(JSON.stringify([data])).items) : null,
  },
  food: {
    dated: (data) => data.date,
    read: (id, data) => (data?.id === id ? one(readFoodLog(JSON.stringify([data])).entries) : null),
  },
  exercise: {
    dated: (data) => data.date,
    read: (id, data, today) =>
      data?.id === id ? one(readExercise(JSON.stringify([data]), today).items) : null,
  },
  water: {
    dated: (data, id) => id,
    read: (id, data) => (id in readWater(JSON.stringify({ [id]: data })).days ? data : null),
  },
  note: {
    dated: (data, id) => id,
    read: (id, data) => (id in readNotes(JSON.stringify({ [id]: data })).notes ? data : null),
  },
  weight: {
    dated: (data, id) => id,
    read: (id, data) =>
      id in readWeight(JSON.stringify({ days: { [id]: data } })).days ? data : null,
  },
  weightUnit: {
    singleton: 'unit',
    read: (id, data) => (WEIGHT_UNIT_OPTIONS.includes(data) ? data : null),
  },
}

export const SYNC_KINDS = Object.keys(KINDS)

/**
 * Checks one record. Returns `{ data, day }` (day is '' for undated kinds), or
 * `{ error }` with 'kind', 'id', 'invalid', 'too-large' or 'too-old'. `data`
 * null means the record was deleted; it needs only a valid kind and id.
 */
export function checkSyncRecord(kind, recordId, data, { today }) {
  const spec = Object.hasOwn(KINDS, kind) ? KINDS[kind] : null
  if (!spec) return { error: 'kind' }
  if (typeof recordId !== 'string' || !ID.test(recordId)) return { error: 'id' }
  if (spec.singleton && recordId !== spec.singleton) return { error: 'id' }
  if (spec.dated && spec.dated({}, recordId) === recordId && !validLogDate(recordId))
    return { error: 'id' }
  if (data === null) {
    const day = spec.dated?.({}, recordId) === recordId ? recordId : ''
    return { data: null, day }
  }
  let size
  try {
    size = JSON.stringify(data)?.length ?? Infinity
  } catch {
    return { error: 'invalid' }
  }
  if (size > SYNC_RECORD_MAX_CHARS) return { error: 'too-large' }
  const normalized = spec.read(recordId, data, today)
  if (normalized === null || normalized === undefined) return { error: 'invalid' }
  const day = spec.dated ? spec.dated(normalized, recordId) : ''
  if (day && day < oldestSyncedDay(today)) return { error: 'too-old' }
  return { data: normalized, day }
}

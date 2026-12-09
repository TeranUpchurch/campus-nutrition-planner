// Water tracking (plan task M8). Approved by the owner on 2026-12-07 as a new
// storage key, per account like the food log: { "2026-12-07": 3, ... } in cups.
// No daily goal: goal wording is health copy and waits for the owner (Phase H).
import { validLogDate } from './foodLog.js'

export const WATER_STORAGE_KEY = 'cnp.water.v1'
/** One US cup. */
export const CUP_ML = 240
/** A ceiling that catches a stuck button, far above any real day. */
export const WATER_MAX_CUPS = 40

const validCups = (value) => Number.isInteger(value) && value > 0 && value <= WATER_MAX_CUPS

/** Stored days; unreadable ones are dropped with a warning, never a blank page. */
export function readWater(raw) {
  if (!raw) return { days: {}, storageWarning: '' }
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      throw new Error('Invalid water log')
    const entries = Object.entries(parsed)
    const days = Object.fromEntries(
      entries.filter(([date, cups]) => validLogDate(date) && validCups(cups)),
    )
    return {
      days,
      storageWarning:
        Object.keys(days).length === entries.length
          ? ''
          : 'Some water entries could not be loaded.',
    }
  } catch {
    return { days: {}, storageWarning: 'Your water log could not be loaded.' }
  }
}

/** Cups on a day, 0 when nothing is logged. */
export function cupsOn(days, date) {
  return days[date] ?? 0
}

/**
 * The log after adding `delta` cups on `date` (a day from 2000 through today),
 * kept between 0 and the ceiling; a day at 0 is left out. Null when the day
 * cannot be logged or nothing would change.
 */
export function changeCups(days, date, delta, today) {
  if (!validLogDate(date) || date > today || !Number.isInteger(delta)) return null
  const current = cupsOn(days, date)
  const next = Math.min(WATER_MAX_CUPS, Math.max(0, current + delta))
  if (next === current) return null
  const updated = { ...days }
  if (next) updated[date] = next
  else delete updated[date]
  return updated
}

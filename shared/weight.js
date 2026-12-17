// Weight log. Approved by the owner on 2026-12-08: a new
// per-account key holding { unit: 'kg' | 'lb', days: { "YYYY-MM-DD": kg } }.
// Neutral by design (AGENT_NOTES human factors): no goal weight, no praise or
// colour for up or down, just the numbers and a smoothed trend.
import { validLogDate } from './foodLog.js'
import { kgToLb, lbToKg } from './profile.js'

export const WEIGHT_STORAGE_KEY = 'cnp.weight.v1'
export const WEIGHT_UNIT_OPTIONS = ['kg', 'lb']
// Same range the profile accepts, so a logged weight can always go into it.
export const WEIGHT_MIN_KG = 30
export const WEIGHT_MAX_KG = 300
export const WEIGHT_RANGES = [30, 90]
// Each day the trend moves 10% of the way to the day's weight (an exponential
// moving average, as in The Hacker's Diet); days without a weight carry it over.
const TREND_SMOOTHING = 0.1

const EMPTY = { unit: 'kg', days: {} }
const roundKg = (kg) => Math.round(kg * 100) / 100
const inRange = (kg) =>
  typeof kg === 'number' && Number.isFinite(kg) && kg >= WEIGHT_MIN_KG && kg <= WEIGHT_MAX_KG

/** Stored weights; unreadable days are dropped with a warning, never a blank page. */
export function readWeight(raw) {
  if (!raw) return { ...EMPTY, storageWarning: '' }
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      throw new Error('Invalid weight log')
    const unit = WEIGHT_UNIT_OPTIONS.includes(parsed.unit) ? parsed.unit : 'kg'
    const stored =
      parsed.days && typeof parsed.days === 'object' && !Array.isArray(parsed.days)
        ? Object.entries(parsed.days)
        : []
    const days = Object.fromEntries(
      stored.filter(([date, kg]) => validLogDate(date) && inRange(kg)),
    )
    const complete = Object.keys(days).length === stored.length && parsed.days !== undefined
    return {
      unit,
      days,
      storageWarning: complete ? '' : 'Some weights could not be loaded.',
    }
  } catch {
    return { ...EMPTY, storageWarning: 'Your weight log could not be loaded.' }
  }
}

/** Kilograms from what was typed, or an error message. */
export function parseWeight(text, unit) {
  const value = Number(String(text).trim().replace(',', '.'))
  if (String(text).trim() === '' || !Number.isFinite(value)) return { error: 'Enter a weight.' }
  const kg = roundKg(unit === 'lb' ? lbToKg(value) : value)
  // Pounds are checked against the whole numbers the message shows (67 to 661),
  // which sit inside 30 to 300 kg, so what is accepted matches what is said.
  const [min, max] =
    unit === 'lb'
      ? [Math.ceil(kgToLb(WEIGHT_MIN_KG)), Math.floor(kgToLb(WEIGHT_MAX_KG))]
      : [WEIGHT_MIN_KG, WEIGHT_MAX_KG]
  if (!inRange(kg) || value < min || value > max) {
    return { error: `Enter a weight from ${min} to ${max} ${unit}.` }
  }
  return { kg }
}

/** A weight for display in the chosen unit, to one decimal. */
export function displayWeight(kg, unit) {
  const value = unit === 'lb' ? kgToLb(kg) : kg
  return (Math.round(value * 10) / 10).toLocaleString('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
}

/** The days after saving a weight, or null for a future or impossible day. */
export function withWeight(days, date, kg, today) {
  if (!validLogDate(date) || date > today || !inRange(kg)) return null
  return { ...days, [date]: roundKg(kg) }
}

export function withoutWeight(days, date) {
  const next = { ...days }
  delete next[date]
  return next
}

/** The most recent weight, or null. */
export function latestWeight(days) {
  const date = Object.keys(days).sort().at(-1)
  return date ? { date, kg: days[date] } : null
}

/**
 * The trend for each date in `dates` (oldest first), from every weight logged
 * up to that day; null before the first weight.
 */
export function weightTrend(days, dates) {
  const logged = Object.keys(days).sort()
  const result = []
  let trend = null
  let index = 0
  let cursor = logged[0]
  if (!cursor) return dates.map((date) => ({ date, trend: null }))
  const step = (day) => {
    if (days[day] !== undefined)
      trend = trend === null ? days[day] : trend + (days[day] - trend) * TREND_SMOOTHING
  }
  for (const date of dates) {
    while (index < logged.length && logged[index] <= date) {
      // Weights between logged days carry over, so only logged days move it.
      cursor = logged[index]
      step(cursor)
      index += 1
    }
    result.push({ date, trend: trend === null ? null : roundKg(trend) })
  }
  return result
}

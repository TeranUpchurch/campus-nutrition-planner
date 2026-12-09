// The nutrition report (plan task M6): daily totals and averages over the last
// 7 or 30 days, from the food log as it is. Pure, so it runs under `node --test`.
import { entriesForDate, summarizeFoodLog } from '../../../shared/foodLog.js'
import { shiftDay } from './logDay.js'

export const TREND_RANGES = [7, 30]

/** The range from the address (`?days=30`); anything else means 7. */
export function trendRange(value) {
  const days = Number(value)
  return TREND_RANGES.includes(days) ? days : TREND_RANGES[0]
}

/** The `days` dates ending today, oldest first. */
export function trendDates(today, days) {
  return Array.from({ length: days }, (_, index) => shiftDay(today, index - days + 1))
}

/** Each day's foods and totals (the same sums as the Dashboard shows for that day). */
export function dailySummaries(entries, dates) {
  return dates.map((date) => {
    const summary = summarizeFoodLog(entriesForDate(entries, date))
    return { date, ...summary }
  })
}

/**
 * Average per day, counting only days with food logged: an unlogged day is a gap
 * in the log, not a day of eating nothing. A nutrient is averaged over the days
 * where at least one food listed it, and `knownDays` says how many those were.
 */
export function averageDays(days) {
  const logged = days.filter((day) => day.count > 0)
  const sums = {}
  const knownDays = {}
  for (const day of logged)
    for (const [id, value] of Object.entries(day.totals)) {
      if (!day.knownCounts[id]) continue
      sums[id] = (sums[id] ?? 0) + value
      knownDays[id] = (knownDays[id] ?? 0) + 1
    }
  const averages = Object.fromEntries(
    Object.entries(sums).map(([id, sum]) => [id, Math.round((sum / knownDays[id]) * 100) / 100]),
  )
  return { loggedDays: logged.length, averages, knownDays }
}

/** A round axis top just above the tallest value (or the target), e.g. 2,640 -> 3,000. */
export function niceMaximum(value) {
  if (!(value > 0)) return 100
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((factor) => factor * magnitude >= value)
  return step * magnitude
}

/** Average cups on the days in `dates` that have water logged (days without are skipped). */
export function waterSummary(waterDays, dates) {
  const cups = dates.map((date) => waterDays[date] ?? 0).filter((count) => count > 0)
  return {
    days: cups.length,
    averageCups: cups.length
      ? Math.round((cups.reduce((a, b) => a + b, 0) / cups.length) * 10) / 10
      : 0,
  }
}

/** Activity over `dates`: active days, total minutes, and known calories burned. */
export function activitySummary(items, dates) {
  const range = new Set(dates)
  const inRange = items.filter((item) => range.has(item.date))
  const known = inRange.filter((item) => item.calories !== null)
  return {
    days: new Set(inRange.map((item) => item.date)).size,
    minutes: inRange.reduce((sum, item) => sum + item.minutes, 0),
    calories: known.length ? known.reduce((sum, item) => sum + item.calories, 0) : null,
    estimated: known.some((item) => item.estimated),
  }
}

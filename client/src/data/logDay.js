// The day being logged or reviewed on Log Food and the Dashboard (plan tasks M1, M3, M4). Pure and clock-free: callers
// pass `today` (the campus date), so it runs under plain `node --test`.
// Relative imports for the same reason.
import { validLogDate } from '../../../shared/foodLog.js'
import { formatDate } from '../../../shared/locale.js'
import { weekDates } from '../../../shared/planningWeek.js'
import { t } from '../i18n/index.js'

/** The earliest day the log accepts (shared/foodLog.js validLogDate). */
export const FIRST_LOG_DAY = '2000-01-01'

/** `date` moved by `days`, as YYYY-MM-DD. Noon UTC keeps it clear of DST changes. */
export function shiftDay(date, days) {
  const day = new Date(`${date}T12:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

/** A loggable day: a real date from FIRST_LOG_DAY through today. */
export function isLoggableDay(date, today) {
  return validLogDate(date) && date >= FIRST_LOG_DAY && date <= today
}

/**
 * The day from the address (`/log?date=2026-12-05`). Anything else, such as a
 * future day, a typo or an impossible date like 2026-02-30, means today.
 */
export function logDayFromParam(value, today) {
  return isLoggableDay(value, today) ? value : today
}

/** The neighbouring day, or null when there is none to log (before 2000, after today). */
export function neighbourDay(date, today, step) {
  const from = isLoggableDay(date, today) ? date : today
  const next = shiftDay(from, step)
  return isLoggableDay(next, today) ? next : null
}

const dateOnly = (date) => new Date(`${date}T12:00:00Z`)

/** "Today", "Yesterday", or a short date such as "Sat, Dec 5" (with the year if not this year). */
export function dayName(date, today) {
  if (date === today) return t('logDay.today')
  if (date === shiftDay(today, -1)) return t('logDay.yesterday')
  return shortDayName(date, today)
}

/** "Sat, Dec 5" (with the year if not this year), never "Today": for use inside sentences. */
export function shortDayName(date, today) {
  return formatDate(dateOnly(date), {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(date.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }),
  })
}

/** Monday to Sunday of the week holding `date` (the week strip, M4). */
export function weekOf(date) {
  return weekDates(date)
}

/** One letter for the weekday: "M", "T", "W"... */
export function weekdayInitial(date) {
  return formatDate(dateOnly(date), { timeZone: 'UTC', weekday: 'narrow' })
}

/** How many foods each day has, for the dots on the week strip. */
export function foodCountsByDay(entries) {
  const counts = {}
  for (const entry of entries) counts[entry.date] = (counts[entry.date] ?? 0) + 1
  return counts
}

/** The full date, for labels read aloud: "Saturday, December 5, 2026". */
export function fullDayName(date) {
  return formatDate(dateOnly(date), {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

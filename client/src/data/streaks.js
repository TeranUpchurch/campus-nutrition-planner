// Logging streaks (plan task M12), written to the human-factors notes in
// AGENT_NOTES: progress is visible but never punitive. A run counts days with
// any food logged (never amounts), is shown only from 2 days, and nothing is
// ever said when a run ends. Logging again after a break gets a welcome back,
// which matters more than any run. Derived from the food log: nothing new stored.
import { shiftDay } from './logDay.js'

/** Days with food logged in a row, ending today (or yesterday, if today is not logged yet). */
export function loggingRun(entries, today) {
  const logged = new Set(entries.map((entry) => entry.date))
  let day = logged.has(today) ? today : shiftDay(today, -1)
  let days = 0
  while (logged.has(day)) {
    days += 1
    day = shiftDay(day, -1)
  }
  return { days, loggedToday: logged.has(today) }
}

/** Two or more days without food before today count as a break worth a welcome. */
export const WELCOME_AFTER_DAYS_OFF = 2

/**
 * What to say on the Dashboard today, or null for nothing:
 *   { kind: 'run', days, loggedToday }  logged 2 or more days in a row
 *   { kind: 'welcome' }                 logged today after a break
 */
export function loggingMessage(entries, today) {
  const { days, loggedToday } = loggingRun(entries, today)
  if (days >= 2) return { kind: 'run', days, loggedToday }
  if (!loggedToday) return null
  const earlier = entries.map((entry) => entry.date).filter((date) => date < today)
  if (!earlier.length) return null
  const last = earlier.sort().at(-1)
  return last < shiftDay(today, -WELCOME_AFTER_DAYS_OFF) ? { kind: 'welcome' } : null
}

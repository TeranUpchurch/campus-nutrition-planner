// Exercise log (plan task M11). Approved by the owner on 2026-12-08: a new
// per-account key holding [{ id, date, name, minutes, calories, estimated }].
// Calories burned are shown for information only and never added to the
// day's calorie target (owner's choice; avoids "earning" food).
import { validLogDate } from './foodLog.js'

export const EXERCISE_STORAGE_KEY = 'cnp.exercise.v1'
export const EXERCISE_NAME_LIMIT = 60
export const EXERCISE_MAX_MINUTES = 600
export const EXERCISE_MAX_CALORIES = 5000
export const EXERCISE_LIMIT = 2000

// Typical values from the Adult Compendium of Physical Activities (2024):
// energy per minute is MET x body weight (kg) / 60.
export const ACTIVITIES = [
  { id: 'walking', label: 'Walking', met: 3.5 },
  { id: 'brisk-walking', label: 'Brisk walking', met: 4.3 },
  { id: 'running', label: 'Running', met: 9.8 },
  { id: 'cycling', label: 'Cycling', met: 7.5 },
  { id: 'swimming', label: 'Swimming', met: 6 },
  { id: 'weights', label: 'Weight training', met: 3.5 },
  { id: 'yoga', label: 'Yoga', met: 2.5 },
  { id: 'dancing', label: 'Dancing', met: 5 },
  { id: 'hiking', label: 'Hiking', met: 6 },
  { id: 'basketball', label: 'Basketball', met: 6.5 },
  { id: 'soccer', label: 'Soccer', met: 7 },
]

/** Calories burned, rounded, or null when the activity or weight is unknown. */
export function estimateCalories(activityId, minutes, kg) {
  const activity = ACTIVITIES.find((item) => item.id === activityId)
  if (!activity || !(kg > 0) || !(minutes > 0)) return null
  return Math.round((activity.met * kg * minutes) / 60)
}

const wholeIn = (value, min, max) => Number.isInteger(value) && value >= min && value <= max

/** Field errors for an activity; empty when it can be saved. */
export function validateExercise(item, today) {
  const errors = {}
  if (!validLogDate(item.date) || item.date > today) errors.date = 'Choose today or an earlier day.'
  const name = typeof item.name === 'string' ? item.name.trim() : ''
  if (!name) errors.name = 'Name the activity.'
  else if (name.length > EXERCISE_NAME_LIMIT)
    errors.name = `Keep the name under ${EXERCISE_NAME_LIMIT} characters.`
  if (!wholeIn(item.minutes, 1, EXERCISE_MAX_MINUTES))
    errors.minutes = `Enter whole minutes from 1 to ${EXERCISE_MAX_MINUTES}.`
  if (item.calories !== null && !wholeIn(item.calories, 0, EXERCISE_MAX_CALORIES))
    errors.calories = `Enter calories from 0 to ${EXERCISE_MAX_CALORIES.toLocaleString('en-US')}, or leave it blank.`
  return errors
}

function readable(item, today) {
  return (
    item &&
    typeof item === 'object' &&
    typeof item.id === 'string' &&
    item.id &&
    typeof item.estimated === 'boolean' &&
    Object.keys(validateExercise(item, today)).length === 0
  )
}

/** Stored activities; unreadable ones are dropped with a warning. */
export function readExercise(raw, today = '9999-12-31') {
  if (!raw) return { items: [], storageWarning: '' }
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) throw new Error('Invalid exercise log')
    const seen = new Set()
    const items = parsed.filter((item) => {
      if (!readable(item, today) || seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
    return {
      items,
      storageWarning: items.length === parsed.length ? '' : 'Some activities could not be loaded.',
    }
  } catch {
    return { items: [], storageWarning: 'Your activity log could not be loaded.' }
  }
}

/** Minutes and known calories for one day. */
export function exerciseTotals(items, date) {
  const day = items.filter((item) => item.date === date)
  const withCalories = day.filter((item) => item.calories !== null)
  return {
    count: day.length,
    minutes: day.reduce((sum, item) => sum + item.minutes, 0),
    calories: withCalories.length
      ? withCalories.reduce((sum, item) => sum + item.calories, 0)
      : null,
    estimated: withCalories.some((item) => item.estimated),
  }
}

import { campusMinute } from './planning.js'

/**
 * Pure helpers for the Meal Plan day view (AGENT_NOTES issue 29), so the rules
 * behind what it shows can be tested without rendering.
 */

export const PLAN_STATS = [
  { id: 'calories', label: 'Calories', unit: 'kcal' },
  { id: 'protein', label: 'Protein', unit: 'g' },
  { id: 'carbs', label: 'Carbs', unit: 'g' },
  { id: 'fat', label: 'Fat', unit: 'g' },
]

/**
 * The campus minute a day's plan is judged at: a future day has every meal ahead
 * (0), a past day has none (1440), today uses the time now in the menu's zone.
 */
export function planMinute(date, today, now, timezone) {
  if (date > today) return 0
  if (date < today) return 1440
  return campusMinute(now, timezone)
}

/**
 * Why a plan has no meals because there was no menu to plan from, or null when a menu
 * was published. Plans saved before 2026-12-21 do not say, so they read as null.
 */
export function noMenuReason(plan) {
  if (plan.menu?.published !== false) return null
  return plan.menu.closed
    ? {
        title: `The dining hall is closed ${plan.menu.closed}.`,
        detail: 'Listed in its own hours.',
      }
    : {
        title: 'No menu is published for this date.',
        detail: 'The hall may be closed, for example during a break.',
      }
}

/** The small label above a planned meal's name. */
export function mealStatusLabel({ logged, expired, timingConflict }) {
  if (logged) return 'Food logged'
  if (expired) return 'Service window passed'
  if (timingConflict) return 'Choose an eating time'
  return 'Suggested meal'
}

/** The "what did you actually eat?" form starts with every food at its planned servings. */
export function reviewPortions(meal) {
  return meal.foods.map((food) => ({ included: true, servings: String(food.servings) }))
}

export function updatePortion(portions, index, change) {
  return portions.map((item, position) => (position === index ? { ...item, ...change } : item))
}

/**
 * A total to show for one nutrient, or null when some foods do not publish it
 * (shown as "—"). Nothing logged yet counts as a known 0.
 */
export function knownTotal(summary, id) {
  return summary.knownCounts[id] || summary.count === 0 ? (summary.totals[id] ?? 0) : null
}

/** True when only some of the logged foods publish this nutrient. */
export function partlyKnown(summary, id) {
  return (summary.knownCounts[id] ?? 0) < summary.count
}

/**
 * The official menu page for a plan: the menu's own source, else its cafe's.
 * The day view used the first school's (undefined) `sourceUrl`, so the link had
 * no href for every school (found 2026-12-07).
 */
export function planSourceUrl(plan) {
  return plan?.menu?.sourceUrl || plan?.menu?.cafe?.sourceUrl || ''
}

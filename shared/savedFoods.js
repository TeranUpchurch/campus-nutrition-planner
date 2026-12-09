// Saved meals and starred foods (plan task M7). Approved by the owner on
// 2026-12-07 as a new storage key, per account like the food log. Each saved
// food is a food-log entry without its id, date and meal, so logging it again is
// the same as repeating an entry and goes through the same validation.
import { foodIdentity, normalizeFoodEntry, validateFoodEntry } from './foodLog.js'

export const SAVED_FOODS_STORAGE_KEY = 'cnp.savedFoods.v1'
export const SAVED_ITEMS_LIMIT = 50
export const SAVED_MEAL_FOODS_LIMIT = 30
export const SAVED_NAME_LIMIT = 60

// Only for validating a stored food, which has no day or meal of its own.
const PLACEHOLDER = { date: '2000-01-01', meal: 'breakfast' }

/** A logged entry as a saved food: the food and servings, without when or where it was eaten. */
export function savedFood(entry) {
  // eslint-disable-next-line no-unused-vars
  const { id, date, meal, ...food } = normalizeFoodEntry({ ...entry, id: '', ...PLACEHOLDER })
  return food
}

const validFood = (food) =>
  food &&
  typeof food === 'object' &&
  Object.keys(validateFoodEntry({ ...food, ...PLACEHOLDER })).length === 0

/** Errors for a saved meal or starred food, keyed like a form's fields. */
export function validateSavedItem(item) {
  const errors = {}
  if (!item || typeof item !== 'object') return { item: 'This saved item could not be read.' }
  if (typeof item.id !== 'string' || !item.id) errors.id = 'Missing id.'
  if (!['meal', 'food'].includes(item.kind)) errors.kind = 'Unknown kind.'
  if (
    typeof item.name !== 'string' ||
    !item.name.trim() ||
    item.name.trim().length > SAVED_NAME_LIMIT
  )
    errors.name = `Enter a name of up to ${SAVED_NAME_LIMIT} characters.`
  if (
    !Array.isArray(item.foods) ||
    !item.foods.length ||
    item.foods.length > (item.kind === 'food' ? 1 : SAVED_MEAL_FOODS_LIMIT) ||
    !item.foods.every(validFood)
  )
    errors.foods = 'This saved item has no foods that can be logged.'
  return errors
}

/** Stored items; anything unreadable is dropped with a warning rather than blanking the page. */
export function readSavedFoods(raw) {
  if (!raw) return { items: [], storageWarning: '' }
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) throw new Error('Invalid saved foods')
    const ids = new Set()
    const items = parsed.filter((item) => {
      if (Object.keys(validateSavedItem(item)).length || ids.has(item.id)) return false
      ids.add(item.id)
      return true
    })
    return {
      items: items.map((item) => ({ ...item, name: item.name.trim() })),
      storageWarning: items.length === parsed.length ? '' : 'Some saved meals could not be loaded.',
    }
  } catch {
    return { items: [], storageWarning: 'Your saved meals could not be loaded.' }
  }
}

/** A suggested name for a meal: its foods' names, shortened to fit. */
export function suggestedMealName(entries) {
  const names = [...new Set(entries.map((entry) => entry.name.trim()))]
  const joined = names.join(' + ')
  return joined.length <= SAVED_NAME_LIMIT ? joined : `${joined.slice(0, SAVED_NAME_LIMIT - 1)}…`
}

/** A new saved meal from logged entries. */
export function mealItem(id, name, entries) {
  return { id, kind: 'meal', name: name.trim(), foods: entries.map(savedFood) }
}

/** A starred food, named after the food. */
export function foodItem(id, entry) {
  return {
    id,
    kind: 'food',
    name: entry.name.trim().slice(0, SAVED_NAME_LIMIT),
    foods: [savedFood(entry)],
  }
}

/** The starred item for this food, if any. */
export function starredItem(items, entry) {
  const identity = foodIdentity(entry)
  return items.find((item) => item.kind === 'food' && foodIdentity(item.foods[0]) === identity)
}

/** Food-log drafts for logging a saved item on a day and meal (new IDs on save). */
export function savedItemDrafts(item, date, meal) {
  return item.foods.map((food) => ({ ...food, id: '', date, meal }))
}

/** Calories in a saved item, or null when any food leaves them out. */
export function savedItemCalories(item) {
  let total = 0
  for (const food of item.foods) {
    if (!Number.isFinite(food.nutrients.calories)) return null
    total += food.nutrients.calories * food.servings
  }
  return Math.round(total)
}

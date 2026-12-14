import { NUTRIENTS, NUTRIENT_LIST } from './nutrients.js'
import { formatNumber } from './locale.js'
import { mealCategory } from './planningEligibility.js'

export const FOOD_LOG_STORAGE_KEY = 'cnp.foodLog.v1'
export const MEALS = [
  { id: 'breakfast', name: 'Breakfast' },
  { id: 'lunch', name: 'Lunch' },
  { id: 'dinner', name: 'Dinner' },
  { id: 'snacks', name: 'Snacks' },
]
export const MAIN_NUTRIENTS = NUTRIENT_LIST.filter((item) =>
  ['energy', 'macros'].includes(item.group),
)
export const EXTRA_NUTRIENTS = NUTRIENT_LIST.filter(
  (item) => !['energy', 'macros'].includes(item.group),
)

const PUBLISHED_IDS = {
  calories: 'calories',
  proteinContent: 'protein',
  carbohydrateContent: 'carbs',
  fatContent: 'fat',
  sodiumContent: 'sodium',
  potassiumContent: 'potassium',
  calciumContent: 'calcium',
  ironContent: 'iron',
}
const MASS_UNITS = { g: 1, mg: 0.001, mcg: 0.000001, µg: 0.000001, μg: 0.000001 }
const NUMBER_PATTERN = /^(?:\d+(?:\.\d*)?|\.\d+)$/

/**
 * Meal to preselect in Log Food for a time of day (minutes after midnight, in
 * the campus time zone), so most entries need one fewer choice (issue 50).
 * Late night and early morning count as snacks.
 */
export function mealForMinute(minute) {
  if (!Number.isFinite(minute)) return ''
  if (minute >= 4 * 60 && minute < 11 * 60) return 'breakfast'
  if (minute >= 11 * 60 && minute < 16 * 60) return 'lunch'
  if (minute >= 16 * 60 && minute < 21 * 60) return 'dinner'
  return 'snacks'
}

export function exactNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : null
  if (typeof value !== 'string' || !NUMBER_PATTERN.test(value.trim())) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export function validLogDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const parsed = new Date(`${date}T12:00:00Z`)
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date &&
    date >= '2000-01-01'
  )
}

/** Only exact amounts with compatible units contribute to dashboard totals. */
export function diningNutrients(item) {
  const result = {}
  for (const nutrient of item.nutrition ?? []) {
    const id = Object.hasOwn(PUBLISHED_IDS, nutrient.id)
      ? PUBLISHED_IDS[nutrient.id]
      : Object.hasOwn(NUTRIENTS, nutrient.id)
        ? nutrient.id
        : null
    if (!id) continue
    const value = exactNumber(nutrient.value)
    if (value === null) continue
    const targetUnit = NUTRIENTS[id].unit
    const unit = String(nutrient.unit ?? '')
      .trim()
      .toLowerCase()
    if (targetUnit === 'kcal' && (!unit || unit === 'kcal')) result[id] = value
    else if (MASS_UNITS[unit] && MASS_UNITS[targetUnit])
      result[id] = (value * MASS_UNITS[unit]) / MASS_UNITS[targetUnit]
  }
  return result
}

/**
 * The page a person can open for one dining food. `detailUrl` is what the server
 * reads for details; for some schools that is a data feed, so the server sends
 * `pageUrl` (a readable page, or null when there is none) alongside it.
 */
export function foodPageUrl(item) {
  return (item.pageUrl === undefined ? item.detailUrl : item.pageUrl) || null
}

export function foodFromDining(item, menu, meal, station) {
  const serving = item.nutrition.find((row) => row.id === 'servingSize')
  return {
    name: item.name,
    serving: serving ? `${serving.value} ${serving.unit}`.trim() : '1 serving (size not published)',
    ingredients: item.ingredients,
    nutrients: diningNutrients(item),
    source: 'dining',
    dining: {
      itemId: item.id,
      schoolId: menu.school.id,
      schoolName: menu.school.name,
      cafeName: menu.cafe.name,
      menuDate: menu.date,
      mealPeriod: meal.name,
      station: station.name,
      sourceUrl: foodPageUrl(item) || menu.cafe.sourceUrl,
      labels: [...item.labels],
      publishedNutrition: item.nutrition.map((row) => ({ ...row })),
    },
  }
}

export function emptyManualFood() {
  return { name: '', serving: '', ingredients: '', nutrients: {} }
}

export function foodFromCommon(food, portion) {
  return {
    name: food.name,
    serving: portion.label === '100 g' ? portion.label : `${portion.label} (${portion.grams} g)`,
    ingredients: '',
    nutrients: Object.fromEntries(
      Object.entries(food.nutrients).map(([id, amount]) => [id, (amount * portion.grams) / 100]),
    ),
    source: 'common',
    common: { fdcId: food.id },
  }
}

export function validateFoodEntry(entry, today) {
  const errors = {}
  if (!entry || typeof entry !== 'object') return { entry: 'Choose a food to log.' }
  if (
    typeof entry.name !== 'string' ||
    !entry.name.trim() ||
    entry.name.trim().length > (entry.source === 'manual' ? 100 : 500)
  )
    errors.name = 'Enter a food name (up to 100 characters).'
  if (
    typeof entry.serving !== 'string' ||
    !entry.serving.trim() ||
    entry.serving.trim().length > 120
  )
    errors.serving = 'Describe one serving, such as 1 cup or 100 g.'
  if (!validLogDate(entry.date) || (today && entry.date > today))
    errors.date = 'Choose today or an earlier valid date.'
  if (!MEALS.some((meal) => meal.id === entry.meal))
    errors.meal = 'Choose breakfast, lunch, dinner, or snacks.'
  const servings = exactNumber(entry.servings)
  if (servings === null || servings < 0.01 || servings > 1000)
    errors.servings = 'Enter a serving amount from 0.01 to 1,000.'
  if (!['manual', 'dining', 'common'].includes(entry.source))
    errors.source = 'Choose a food source.'
  if (
    typeof entry.ingredients !== 'string' ||
    entry.ingredients.length > (entry.source === 'dining' ? 10000 : 1000)
  )
    errors.ingredients = 'Keep ingredients under 1,000 characters.'
  if (!entry.nutrients || typeof entry.nutrients !== 'object' || Array.isArray(entry.nutrients))
    errors.nutrients = 'Nutrition values could not be read.'
  else
    for (const [id, value] of Object.entries(entry.nutrients)) {
      if (value === '' || value === null || value === undefined) continue
      if (
        !Object.hasOwn(NUTRIENTS, id) ||
        exactNumber(value) === null ||
        exactNumber(value) > 1000000
      )
        errors[id] = 'Enter a number from 0 to 1,000,000, or leave it blank.'
    }
  if (entry.source === 'dining') {
    const dining = entry.dining
    if (
      !dining ||
      !validLogDate(dining.menuDate) ||
      !['itemId', 'schoolId', 'schoolName', 'cafeName', 'mealPeriod', 'station', 'sourceUrl'].every(
        (key) => typeof dining[key] === 'string',
      ) ||
      !Array.isArray(dining.labels) ||
      !dining.labels.every((label) => typeof label === 'string') ||
      !Array.isArray(dining.publishedNutrition) ||
      !dining.publishedNutrition.every(
        (row) =>
          row && ['id', 'label', 'value', 'unit'].every((key) => typeof row[key] === 'string'),
      )
    )
      errors.dining = 'Dining details could not be read. Choose this food from the menu again.'
  }
  if (
    entry.source === 'common' &&
    (!Number.isSafeInteger(entry.common?.fdcId) || entry.common.fdcId <= 0)
  )
    errors.common = 'USDA food details could not be read. Choose the food again.'
  return errors
}

export function normalizeFoodEntry(entry) {
  const nutrients = {}
  for (const [id, value] of Object.entries(entry.nutrients ?? {})) {
    const amount = exactNumber(value)
    if (Object.hasOwn(NUTRIENTS, id) && amount !== null) nutrients[id] = amount
  }
  return {
    id: typeof entry.id === 'string' ? entry.id : '',
    name: entry.name.trim(),
    serving: entry.serving.trim(),
    ingredients: entry.ingredients.trim(),
    date: entry.date,
    meal: entry.meal,
    servings: exactNumber(entry.servings),
    source: entry.source,
    nutrients,
    dining: entry.source === 'dining' ? entry.dining : null,
    ...(entry.source === 'common' ? { common: { fdcId: entry.common.fdcId } } : {}),
  }
}

export function readFoodLog(raw) {
  if (!raw) return { entries: [], storageWarning: '' }
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) throw new Error('Invalid food log')
    const ids = new Set()
    const entries = parsed
      .filter((entry) => {
        if (
          !entry?.id ||
          typeof entry.id !== 'string' ||
          ids.has(entry.id) ||
          Object.keys(validateFoodEntry(entry)).length
        )
          return false
        ids.add(entry.id)
        return true
      })
      .map(normalizeFoodEntry)
    return {
      entries,
      storageWarning:
        entries.length === parsed.length
          ? ''
          : 'Some saved foods could not be loaded. Please check your food log.',
    }
  } catch {
    return {
      entries: [],
      storageWarning:
        'Your saved food log could not be loaded. Browser storage may be unavailable.',
    }
  }
}

export function entriesForDate(entries, date) {
  return entries.filter((entry) => entry.date === date)
}

/**
 * The same food whatever the day, meal or servings: used to list recent foods once
 * and to tell whether a food is starred.
 */
export function foodIdentity(entry) {
  return JSON.stringify([
    entry.source,
    entry.common?.fdcId,
    entry.dining?.schoolId,
    entry.dining?.cafeName,
    entry.name,
    entry.serving,
    entry.ingredients,
    Object.entries(entry.nutrients).sort(([a], [b]) => a.localeCompare(b)),
  ])
}

/** Most recent distinct foods, retaining the latest portion and nutrition snapshot. */
export function recentFoods(entries, limit = 6) {
  const seen = new Set()
  return entries
    .slice()
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((entry) => {
      const key = foodIdentity(entry)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, limit)
}

/** A repeat is a new log, never an update to the historical entry. */
export function repeatFoodEntry(entry, date, meal) {
  return normalizeFoodEntry({ ...entry, id: '', date, meal })
}

/** The most one quick add can hold, to catch typos such as an extra zero. */
export const QUICK_ADD_MAX_CALORIES = 10000

/**
 * A quick add: calories, and macros if known, with no food to look
 * up. It is an ordinary manual entry of one serving, so it needs no new format;
 * `name` and `serving` come from the caller's text catalog.
 */
export function quickAddEntry(values, { date, meal, today, name, serving }) {
  const nutrients = {}
  for (const item of MAIN_NUTRIENTS) {
    const value = values[item.id]
    const text = typeof value === 'string' ? value.trim() : value
    if (text !== '' && text !== undefined && text !== null) nutrients[item.id] = text
  }
  const entry = {
    name,
    serving,
    ingredients: '',
    date,
    meal,
    servings: 1,
    source: 'manual',
    nutrients,
  }
  const errors = validateFoodEntry(entry, today)
  const calories = exactNumber(nutrients.calories ?? null)
  if (calories === null || calories <= 0 || calories > QUICK_ADD_MAX_CALORIES)
    errors.calories = 'Enter calories from 1 to 10,000.'
  return { entry, errors }
}

/**
 * New entries copying one day's foods (or one meal's) to another day, with the
 * same foods, meals, servings and nutrition. The copies have no
 * ID, so saving gives them new ones and the originals stay as they are.
 */
export function copyFoodEntries(entries, fromDate, toDate, meal) {
  return entriesForDate(entries, fromDate)
    .filter((entry) => !meal || entry.meal === meal)
    .map((entry) => repeatFoodEntry(entry, toDate, entry.meal))
}

export function summarizeFoodLog(entries) {
  const totals = {}
  const knownCounts = {}
  for (const entry of entries) {
    for (const [id, value] of Object.entries(entry.nutrients)) {
      if (!Object.hasOwn(NUTRIENTS, id) || !Number.isFinite(value) || value < 0) continue
      totals[id] = (totals[id] ?? 0) + value * entry.servings
      knownCounts[id] = (knownCounts[id] ?? 0) + 1
    }
  }
  for (const id of Object.keys(totals)) totals[id] = Math.round(totals[id] * 10000) / 10000
  return { totals, knownCounts, count: entries.length }
}

export function formatAmount(value) {
  return formatNumber(value, { maximumFractionDigits: 2 })
}

/**
 * How much was eaten, in words: "1 medium" for one serving rather than
 * "1 × 1 medium", "2 × 1 cup" for more, and "1 serving" when the serving
 * has no unit of its own.
 */
export function servingText(servings, serving = '') {
  const size = String(serving ?? '').trim()
  const unitless = size === '' || size === '1'
  if (Number(servings) === 1) return unitless ? '1 serving' : size
  return unitless ? `${formatAmount(servings)} servings` : `${formatAmount(servings)} × ${size}`
}

/** Calories as whole numbers: the estimates are not precise to the decimal. */
export function formatCalories(value) {
  return formatNumber(Math.round(Number(value) || 0), { maximumFractionDigits: 0 })
}

/**
 * A day's or a meal's total for display: whole calories, grams with one decimal
 * from 10 g up ("110.1 g"), and small amounts with two ("0.93 g"). Totals are
 * sums of estimates, so more digits would only suggest false precision (U30).
 */
export function formatTotal(value, unit) {
  if (unit === 'kcal') return formatCalories(value)
  if (unit === 'g' && Math.abs(Number(value)) >= 10) {
    return formatNumber(Number(value), { maximumFractionDigits: 1 })
  }
  return formatAmount(value)
}

/**
 * One published nutrition line for display, rounded like the totals so a menu
 * never shows "398.596 kcal". Anything that is not a plain number ("< 5") is
 * shown as the school wrote it.
 */
export function formatPublished(nutrient) {
  const unit = nutrient.unit || (nutrient.id === 'calories' ? 'kcal' : '')
  const amount = exactNumber(nutrient.value)
  const value = amount === null ? String(nutrient.value) : formatTotal(amount, unit)
  return unit ? `${value} ${unit}` : value
}

/**
 * The log meal for a dining meal period: the planner's reading of its name
 * (brunch counts as lunch), or the time of day for names like "Grill".
 */
export function mealForPeriod(name, minute) {
  return mealCategory(typeof name === 'string' ? name : '') ?? mealForMinute(minute)
}

/**
 * One serving of a dining food, logged to the menu's day and the meal its period
 * names: what the Log button on a dining card saves in one tap. Null when a
 * student should review first: no published calories (it would log as nothing),
 * or a menu for a day that has not come yet (which day they ate it is a guess).
 */
export function quickDiningEntry(item, menu, meal, station, { today, minute }) {
  if (menu.date > today) return null
  const entry = {
    ...foodFromDining(item, menu, meal, station),
    date: menu.date,
    meal: mealForPeriod(meal.name, minute),
    servings: 1,
  }
  if (!(entry.nutrients.calories >= 0)) return null
  return Object.keys(validateFoodEntry(entry, today)).length ? null : entry
}

export function foodLogLink({ item, menu, meal, station }) {
  const params = new URLSearchParams({
    source: 'dining',
    school: menu.school.id,
    menuDate: menu.date,
    food: item.id,
    period: meal.id,
    station: station.id,
  })
  return `/log?${params}`
}

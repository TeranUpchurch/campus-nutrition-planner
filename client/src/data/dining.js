import { DINING_SCHOOLS, diningSchool } from '../../../shared/diningSchools.js'
import { campusMinute, serviceWindow } from '../../../shared/planningEligibility.js'
import { formatDate } from '../../../shared/locale.js'
import { mealForMinute } from '../../../shared/foodLog.js'

export { DINING_SCHOOLS }
export const SCHOOL_STORAGE_KEY = 'cnp.school.v1'
const CAMPUS_TIMEZONE = 'America/Los_Angeles'
/** Schools in alphabetical order, for pickers. */
export const DINING_SCHOOL_OPTIONS = [...DINING_SCHOOLS].sort((a, b) =>
  a.name.localeCompare(b.name, 'en'),
)
// Words a school can be found by: its name, short names and dining hall.
const searchText = (school) =>
  [school.name, school.id.replaceAll('-', ' '), ...school.aliases, school.cafe.name]
    .join(' ')
    .toLowerCase()

/** Schools whose name, short name or dining hall contains every typed word. */
export function matchingSchools(query, schools = DINING_SCHOOL_OPTIONS) {
  const words = query
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean)
  return words.length
    ? schools.filter((school) => words.every((word) => searchText(school).includes(word)))
    : schools
}

export const DIETARY_LABELS = ['Vegetarian', 'Vegan', 'Halal']

export function resolveDiningSchool(value) {
  const query = value.toLowerCase().replace(/[,-]/g, ' ').trim().replace(/\s+/g, ' ')
  return (
    DINING_SCHOOLS.find((school) =>
      [school.name.toLowerCase(), school.id.replaceAll('-', ' '), ...school.aliases].includes(
        query,
      ),
    ) ?? null
  )
}

/** The school this browser chose, or null before one is chosen. */
export function chosenDiningSchool() {
  try {
    return diningSchool(localStorage.getItem(SCHOOL_STORAGE_KEY)) ?? null
  } catch {
    return null
  }
}

export function selectedDiningSchool() {
  try {
    return diningSchool(localStorage.getItem(SCHOOL_STORAGE_KEY)) ?? DINING_SCHOOLS[0]
  } catch {
    return DINING_SCHOOLS[0]
  }
}

/**
 * The zone that decides "today" for logging and the header date: the saved
 * school's, or this device's before any school is chosen (AGENT_NOTES issue 85,
 *). Before, guests always got Pacific time, so an East-coast
 * student logging after 9 pm got yesterday's date.
 */
export function todayTimezoneFor(storedSchoolId, deviceZone) {
  return diningSchool(storedSchoolId)?.timezone ?? validTimezone(deviceZone) ?? CAMPUS_TIMEZONE
}

export function todayTimezone() {
  let stored = null
  try {
    stored = localStorage.getItem(SCHOOL_STORAGE_KEY)
  } catch {
    /* Storage blocked: fall back to the device zone. */
  }
  let device = null
  try {
    device = Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    /* Very old engines: fall back to campus time. */
  }
  return todayTimezoneFor(stored, device)
}

export function campusToday(now = new Date(), timezone = todayTimezone()) {
  // Fixed locale on purpose: the parts are parsed, not displayed (see shared/locale.js).
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const get = (type) => parts.find((part) => part.type === type).value
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function formatDiningDate(date) {
  return formatDate(new Date(`${date}T12:00:00Z`), {
    timeZone: CAMPUS_TIMEZONE,
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  })
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = (value) => (typeof value === 'string' ? value : '')
const list = (value) => (Array.isArray(value) ? value : [])
// Keep real ids (string or number) exactly as sent; only fill in missing ones.
const idOf = (value, fallback) =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : fallback

// Many schools publish meals without hours. Opening on Breakfast at dinner time
// hides the food a student came for, so match the meal's name to the time of
// day instead (the same slots Log Food preselects). After dinner, dinner stays
// shown, as it does when hours are known.
const MEAL_NAMES = {
  breakfast: [/breakfast|brunch/i],
  lunch: [/lunch|brunch/i],
  dinner: [/dinner|supper/i],
  snacks: [/late|night|snack/i, /dinner|supper/i],
}

function mealNamedForTime(meals, minute) {
  for (const pattern of MEAL_NAMES[mealForMinute(minute)] ?? []) {
    const meal = meals.find((candidate) => pattern.test(text(candidate.name)))
    if (meal) return meal
  }
  return null
}

/**
 * Meal period to show first. For today's menu: the meal being served now, else
 * the next one, else (after the last service) the last one. Without readable
 * hours, the meal whose name fits the time of day. Other dates start with the
 * first meal.
 */
export function defaultMealId(menu, now = new Date()) {
  const meals = menu?.meals ?? []
  if (!meals.length) return 'all'
  if (menu.date !== campusToday(now, menu.timezone)) return meals[0].id
  const minute = campusMinute(now, menu.timezone)
  const timed = meals
    .map((meal) => ({ id: meal.id, window: serviceWindow(meal.hours) }))
    .filter(({ window }) => window)
  if (!timed.length) return mealNamedForTime(meals, minute)?.id ?? meals[0].id
  const current = timed.find(({ window }) => window.start <= minute && minute < window.end)
  const next = timed
    .filter(({ window }) => window.start > minute)
    .sort((a, b) => a.window.start - b.window.start)[0]
  const last = timed.reduce((latest, meal) => (meal.window.end > latest.window.end ? meal : latest))
  return (current ?? next ?? last).id
}

export function isValidMenuDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false
  const parsed = new Date(`${value}T12:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function validTimezone(value) {
  if (typeof value !== 'string' || !value) return null
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }) // only checks that the zone exists
    return value
  } catch {
    return null
  }
}

function validTimestamp(value) {
  return typeof value === 'string' && !Number.isNaN(new Date(value).getTime()) ? value : null
}

function normalizeItem(item, index) {
  return {
    ...item,
    id: idOf(item.id, `item-${index}`),
    name: text(item.name),
    description: text(item.description),
    ingredients: text(item.ingredients),
    subStation: text(item.subStation),
    labels: list(item.labels).filter((label) => typeof label === 'string'),
    nutrition: list(item.nutrition).filter(isObject),
  }
}

/**
 * Turn whatever the dining API returned into a shape the UI can always render
 * (AGENT_NOTES issue 74). Broken or missing parts become empty values; a reply
 * that is not a menu object at all (for example an HTML page) throws an error in
 * the same { message, status } shape as services/api.js, so the page shows a
 * message instead of crashing.
 */
export function normalizeDiningMenu(raw, schoolId = '') {
  if (!isObject(raw)) {
    throw { message: 'The dining service sent an unexpected reply. Try again.', status: 502 }
  }
  return {
    ...raw,
    school: isObject(raw.school) ? raw.school : { id: schoolId, name: '' },
    cafe: isObject(raw.cafe) ? raw.cafe : { name: '' },
    timezone: validTimezone(raw.timezone) ?? CAMPUS_TIMEZONE,
    date: isValidMenuDate(raw.date) ? raw.date : '',
    fetchedAt: validTimestamp(raw.fetchedAt),
    availableDates: list(raw.availableDates).filter(
      (option) => isObject(option) && isValidMenuDate(option.date),
    ),
    hours: {
      daily: list(raw.hours?.daily).filter(isObject),
      weekly: list(raw.hours?.weekly).filter(isObject),
    },
    otherCafes: list(raw.otherCafes).filter(isObject),
    meals: list(raw.meals)
      .filter(isObject)
      .map((meal, mealIndex) => ({
        ...meal,
        id: idOf(meal.id, `meal-${mealIndex}`),
        name: text(meal.name),
        stations: extrasLast(
          list(meal.stations)
            .filter(isObject)
            .map((station, stationIndex) => ({
              ...station,
              id: idOf(station.id, `station-${stationIndex}`),
              name: text(station.name),
              // A food without a name cannot be recognized or logged (MIT lists some).
              items: list(station.items)
                .filter(isObject)
                .map(normalizeItem)
                .filter((item) => item.name.trim() !== ''),
            })),
        ),
      })),
  }
}

// Stations a student looks past to find a meal: desserts, and add-ons such as
// toppings, sauces and drinks. Names come from the schools' own menus (issue 56).
const EXTRA_STATION =
  /\b(desserts?|sweets?|treats|ice cream|condiments|toppings|dressings|sauces|beverages?|spa water)\b/i

/** Dessert and add-on stations after the rest, each group in menu order (issue 56). */
export function extrasLast(stations) {
  const extras = stations.filter((station) => EXTRA_STATION.test(station.name))
  if (!extras.length) return stations
  return [...stations.filter((station) => !EXTRA_STATION.test(station.name)), ...extras]
}

/** Same guard for the single-food detail reply. */
export function normalizeDiningFood(raw) {
  if (!isObject(raw)) {
    throw { message: 'The food details could not be read. Try again.', status: 502 }
  }
  return normalizeItem(raw, 0)
}

/**
 * Whether a dining site's own status line says the hall is serving now.
 * Bon Appétit writes "Serving Lunch Til 2:00 pm" or "Currently Closed"; others
 * may write "Open" or "Open now". "Opens at 5:00 pm" means closed.
 */
export function diningStatusOpen(status = '') {
  return /^\s*(now\s+)?(serving|open)\b/i.test(status) && !/\bclosed\b/i.test(status)
}

export function filterDiningMeals(meals, { mealId = 'all', search = '', dietaryLabel = 'all' }) {
  const query = search.trim().toLowerCase()
  return meals
    .filter((meal) => mealId === 'all' || meal.id === mealId)
    .map((meal) => ({
      ...meal,
      stations: meal.stations
        .map((station) => ({
          ...station,
          items: station.items.filter((item) => {
            const matchesSearch = [
              item.name,
              item.description,
              item.ingredients,
              item.subStation,
              station.name,
            ].some((value) => value.toLowerCase().includes(query))
            return matchesSearch && (dietaryLabel === 'all' || item.labels.includes(dietaryLabel))
          }),
        }))
        .filter((station) => station.items.length > 0),
    }))
    .filter((meal) => meal.stations.length > 0)
}

/**
 * Counts for the filtered menu, and whether stations start open: they open when
 * there are only a few, or when a search or label is narrowing the list (issue 56).
 */
export function diningMenuSummary(filteredMeals, { search = '', dietaryLabel = 'all' } = {}) {
  let itemCount = 0
  let stationCount = 0
  for (const meal of filteredMeals) {
    stationCount += meal.stations.length
    for (const station of meal.stations) itemCount += station.items.length
  }
  return {
    itemCount,
    stationCount,
    stationsOpen: stationCount <= 3 || search.trim() !== '' || dietaryLabel !== 'all',
  }
}

/** The dates offered in the menu date select; the chosen date is always included. */
export function menuDateOptions(availableDates, date) {
  return availableDates.some((option) => option.date === date)
    ? availableDates
    : [{ date, label: formatDiningDate(date) }, ...availableDates]
}

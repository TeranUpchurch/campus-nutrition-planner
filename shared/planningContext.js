import {
  ACTIVITY_LEVELS,
  DIET_PREFERENCES,
  FOCUS_OPTIONS,
  GOAL_OPTIONS,
  RESTRICTION_OPTIONS,
  TRAINING_OPTIONS,
  normalizeProfile,
  validateProfile,
} from './profile.js'
import {
  MEALS,
  normalizeFoodEntry,
  summarizeFoodLog,
  validateFoodEntry,
  validLogDate,
} from './foodLog.js'
import { NUTRIENTS } from './nutrients.js'
import { diningSchool } from './diningSchools.js'
import { serviceWindow } from './planningEligibility.js'

export const PLAN_STORAGE_KEY = 'cnp.plan.v1'
export const PORTIONS = [0.5, 1, 1.5, 2]
export const DEFAULT_PLANNING_SETTINGS = { duration: 25, buffer: 10 }

function invalid(message) {
  const error = new Error(message)
  error.statusCode = 400
  throw error
}
const record = (value) => value && typeof value === 'object' && !Array.isArray(value)
const id = (value) => typeof value === 'string' && value.length > 0 && value.length <= 200
const time = (value) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

export function normalizePlanningContext(raw, today) {
  if (!record(raw) || !record(raw.profile))
    invalid('Complete your nutrition profile before creating a plan.')
  const profile = normalizeProfile(raw.profile)
  if (Object.keys(validateProfile(profile)).length)
    invalid('Complete your nutrition profile before creating a plan.')
  for (const [key, choices] of Object.entries({
    activityLevel: ACTIVITY_LEVELS,
    dietPreference: DIET_PREFERENCES,
    focus: FOCUS_OPTIONS,
    goal: GOAL_OPTIONS,
    training: TRAINING_OPTIONS,
  })) {
    if (!choices.some((choice) => choice.value === profile[key]))
      invalid('Check your profile preferences.')
  }
  if (
    profile.restrictions.length > RESTRICTION_OPTIONS.length ||
    profile.restrictions.some(
      (value) => !RESTRICTION_OPTIONS.some((choice) => choice.value === value),
    )
  ) {
    invalid('Check your dietary restrictions.')
  }
  profile.restrictions = [...new Set(profile.restrictions)].sort()
  if (!diningSchool(raw.schoolId)) invalid('Choose a supported school in Campus Dining.')
  const daysAway = today ? (Date.parse(raw.date) - Date.parse(today)) / 86400000 : 0
  if (!validLogDate(raw.date) || (today && (daysAway < 0 || daysAway > 14)))
    invalid('Choose a campus date from today through the next two weeks.')
  if (!Array.isArray(raw.events) || raw.events.length > 100)
    invalid('Your schedule is too large or invalid.')
  const events = raw.events
    .map((event) => {
      if (
        !record(event) ||
        !Array.isArray(event.days) ||
        !event.days.length ||
        event.days.length > 7 ||
        event.days.some((day) => !Number.isInteger(day) || day < 0 || day > 6) ||
        !time(event.startTime) ||
        !time(event.endTime) ||
        event.startTime >= event.endTime
      ) {
        invalid('Check your schedule times before creating a plan.')
      }
      return {
        days: [...new Set(event.days)].sort(),
        startTime: event.startTime,
        endTime: event.endTime,
      }
    })
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
  if (!Array.isArray(raw.logs) || raw.logs.length > 250)
    invalid('Today has too many food entries to plan automatically.')
  const seen = new Set()
  const logs = raw.logs
    .map((entry) => {
      if (
        !record(entry) ||
        !id(entry.id) ||
        seen.has(entry.id) ||
        entry.date !== raw.date ||
        !MEALS.some((meal) => meal.id === entry.meal) ||
        typeof entry.servings !== 'number' ||
        !Number.isFinite(entry.servings) ||
        entry.servings < 0.01 ||
        entry.servings > 1000 ||
        !record(entry.nutrients) ||
        Object.keys(entry.nutrients).length > Object.keys(NUTRIENTS).length ||
        Object.entries(entry.nutrients).some(
          ([key, value]) =>
            !Object.hasOwn(NUTRIENTS, key) ||
            typeof value !== 'number' ||
            !Number.isFinite(value) ||
            value < 0 ||
            value > 1000000,
        )
      ) {
        invalid('A logged food has invalid nutrition or portions. Check your food log.')
      }
      seen.add(entry.id)
      return {
        id: entry.id,
        date: entry.date,
        meal: entry.meal,
        servings: entry.servings,
        nutrients: Object.fromEntries(
          Object.entries(entry.nutrients).sort(([a], [b]) => a.localeCompare(b)),
        ),
      }
    })
    .sort((a, b) => a.id.localeCompare(b.id))
  const settings = { ...DEFAULT_PLANNING_SETTINGS, ...(record(raw.settings) ? raw.settings : {}) }
  if (
    !Number.isInteger(settings.duration) ||
    settings.duration < 15 ||
    settings.duration > 60 ||
    !Number.isInteger(settings.buffer) ||
    settings.buffer < 0 ||
    settings.buffer > 30
  ) {
    invalid('Choose 15-60 minutes to eat and a 0-30 minute schedule buffer.')
  }
  const keptMeals = raw.keptMeals ?? []
  if (!Array.isArray(keptMeals) || keptMeals.length > 4) invalid('Too many meals were kept.')
  const keptIds = new Set()
  for (const meal of keptMeals) {
    if (
      !record(meal) ||
      !id(meal.periodId) ||
      keptIds.has(meal.periodId) ||
      !Array.isArray(meal.foods) ||
      !meal.foods.length ||
      meal.foods.length > 4 ||
      meal.foods.some(
        (food) => !record(food) || !id(food.candidateId) || !PORTIONS.includes(food.servings),
      )
    ) {
      invalid('A kept meal could not be read. Try creating a new plan.')
    }
    keptIds.add(meal.periodId)
  }
  return {
    schoolId: raw.schoolId,
    date: raw.date,
    profile,
    events,
    logs,
    settings: { duration: settings.duration, buffer: settings.buffer },
    keptMeals: keptMeals.map((meal) => ({
      periodId: meal.periodId,
      foods: meal.foods.map(({ candidateId, servings }) => ({ candidateId, servings })),
    })),
  }
}

export function planningContextKey(context) {
  const { schoolId, date, profile, events, logs, settings } = normalizePlanningContext(context)
  return JSON.stringify({ schoolId, date, profile, events, logs, settings })
}

export function compactLog(entries, date) {
  return entries
    .filter((entry) => entry.date === date)
    .map(({ id, date, meal, servings, nutrients }) => ({ id, date, meal, servings, nutrients }))
}

export function mealEntries(plan, meal) {
  return meal.foods.map(({ food, servings }, index) =>
    normalizeFoodEntry({
      ...food,
      id: 'plan:' + plan.id + ':' + meal.id + ':' + index,
      date: plan.date,
      meal: meal.category,
      servings,
    }),
  )
}

export function mealIsLogged(plan, meal, entries) {
  return entries.some((entry) => entry.date === plan.date && entry.meal === meal.category)
}

export function mealServiceEnd(meal) {
  return serviceWindow(meal.hours)?.end ?? meal.endMinute
}

export function projectedNutrition(plan, entries, minute = 0) {
  const consumed = entries.filter((entry) => entry.date === plan.date)
  const planned = plan.meals
    .filter((meal) => !mealIsLogged(plan, meal, consumed) && mealServiceEnd(meal) > minute)
    .flatMap((meal) => mealEntries(plan, meal))
  return {
    consumed: summarizeFoodLog(consumed),
    planned: summarizeFoodLog(planned),
    projected: summarizeFoodLog([...consumed, ...planned]),
  }
}

export function readSavedPlan(raw, date) {
  if (!raw) return { plan: null, warning: '' }
  try {
    const plan = JSON.parse(raw)
    const validOption = (meal) =>
      record(meal) &&
      id(meal.id) &&
      typeof meal.reason === 'string' &&
      Array.isArray(meal.foods) &&
      meal.foods.length > 0 &&
      meal.foods.length <= 4 &&
      meal.foods.every(
        (item) =>
          record(item) &&
          id(item.candidateId) &&
          PORTIONS.includes(item.servings) &&
          record(item.food) &&
          item.food.source === 'dining' &&
          item.food.dining?.schoolId === plan.schoolId &&
          item.food.dining?.menuDate === plan.date &&
          !Object.keys(
            validateFoodEntry({
              ...item.food,
              date: plan.date,
              meal: 'lunch',
              servings: item.servings,
            }),
          ).length,
      )
    if (
      !record(plan) ||
      plan.version !== 1 ||
      !id(plan.id) ||
      !validLogDate(plan.date) ||
      !diningSchool(plan.schoolId) ||
      typeof plan.contextKey !== 'string' ||
      !['rules', 'claude'].includes(plan.mode) ||
      (plan.requestedAI !== undefined && typeof plan.requestedAI !== 'boolean') ||
      typeof plan.notice !== 'string' ||
      !record(plan.menu) ||
      typeof plan.menu.signature !== 'string' ||
      !record(plan.menu.cafe) ||
      typeof plan.menu.cafe.name !== 'string' ||
      !record(plan.settings) ||
      !Number.isInteger(plan.settings.duration) ||
      plan.settings.duration < 15 ||
      plan.settings.duration > 60 ||
      !Number.isInteger(plan.settings.buffer) ||
      plan.settings.buffer < 0 ||
      plan.settings.buffer > 30 ||
      !record(plan.goals) ||
      ['calories', 'protein', 'carbs', 'fat'].some((key) => !Number.isFinite(plan.goals[key])) ||
      !Array.isArray(plan.warnings) ||
      plan.warnings.some((value) => typeof value !== 'string') ||
      !Array.isArray(plan.meals) ||
      plan.meals.length > 4 ||
      plan.meals.some(
        (meal) =>
          !validOption(meal) ||
          typeof meal.name !== 'string' ||
          typeof meal.hours !== 'string' ||
          typeof meal.kept !== 'boolean' ||
          (meal.timingConflict !== undefined && typeof meal.timingConflict !== 'boolean') ||
          (meal.timingStatus !== undefined &&
            !['available', 'split', 'short', 'conflict'].includes(meal.timingStatus)) ||
          (meal.timeSegments !== undefined &&
            (!Array.isArray(meal.timeSegments) ||
              meal.timeSegments.length < 1 ||
              meal.timeSegments.length > 105 ||
              meal.timeSegments.some(
                (segment) =>
                  !record(segment) ||
                  !Number.isInteger(segment.start) ||
                  !Number.isInteger(segment.end) ||
                  segment.start < 0 ||
                  segment.end > 1440 ||
                  segment.start >= segment.end,
              ))) ||
          !MEALS.some((group) => group.id === meal.category) ||
          !time(meal.time) ||
          !time(meal.endTime) ||
          !Number.isInteger(meal.endMinute) ||
          meal.endMinute < 0 ||
          meal.endMinute > 1440 ||
          !Array.isArray(meal.alternatives) ||
          meal.alternatives.length > 6 ||
          !meal.alternatives.every(validOption),
      )
    )
      throw new Error('Invalid plan')
    return { plan: plan.date === date ? plan : null, warning: '' }
  } catch {
    return { plan: null, warning: 'Your saved plan could not be loaded. Create a new plan.' }
  }
}

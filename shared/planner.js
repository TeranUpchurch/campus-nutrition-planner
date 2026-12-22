import { foodRole, isPrimaryFood, mealBuildingFood } from './planningFoodRoles.js'
import { foodFromDining, summarizeFoodLog, validateFoodEntry } from './foodLog.js'
import { getNutrientGoals } from './nutrients.js'
import { personalizedGoals } from './requirements.js'
import { normalizePlanningContext, planningContextKey, PORTIONS } from './planningContext.js'
import { closedPeriod } from './closedPeriod.js'
import {
  campusMinute,
  eligibleFood,
  mealTimeWindows,
  mealCategory,
  menuSignature,
  minuteClock,
  serviceWindow,
} from './planningEligibility.js'

const MACROS = ['calories', 'protein', 'carbs', 'fat']
const round = (value) => Math.round(value * 10000) / 10000

export function optionTotals(foods) {
  return summarizeFoodLog(
    foods.map(({ food, servings }) => ({ nutrients: food.nutrients, servings })),
  )
}

function optionScore(foods, desired, profile, previouslyUsed) {
  const { totals, knownCounts } = optionTotals(foods)
  let score = 0
  for (const [key, weight] of [
    ['calories', 3],
    ['protein', 1.4],
    ['carbs', 0.6],
    ['fat', 0.6],
  ]) {
    const goal = desired[key] ?? 0
    score +=
      (weight * Math.abs((totals[key] ?? 0) - goal)) / Math.max(goal, key === 'calories' ? 150 : 10)
    if (!knownCounts[key]) score += 0.25
  }
  for (const [key, goal] of Object.entries(desired)) {
    if (MACROS.includes(key) || key === 'sodium' || !goal || !knownCounts[key]) continue
    score += 0.08 * Math.max(0, 1 - totals[key] / goal)
  }
  if (desired.sodium && totals.sodium > desired.sodium) {
    score += (profile.focus === 'lowSodium' ? 3 : 0.5) * (totals.sodium / desired.sodium - 1)
  }
  if (profile.focus === 'lowSodium' && knownCounts.sodium !== foods.length) score += 0.8
  const roles = foods.map(({ food }) => foodRole(food))
  if (!roles.includes('produce')) score += 0.25
  if (roles.filter((role) => role === 'starch').length > 1) score += 0.5
  if (
    foods.some(({ food }) => /burger|sandwich|burrito|wrap/i.test(food.name)) &&
    foods.some(({ food }) => /^(?!.*with).*\b(tortilla|bread|bun)\b/i.test(food.name))
  )
    score += 0.6
  score += foods.length * 0.035
  for (const item of foods) {
    if (previouslyUsed.has(item.food.dining.itemId)) score += 0.15
    score += Math.abs(item.servings - 1) * 0.025
    if (profile.dietPreference === 'flexitarian' || profile.dietPreference === 'mediterranean') {
      if (!item.food.dining.labels.some((label) => /^(vegan|vegetarian)$/i.test(label)))
        score += 0.06
    }
  }
  return score
}

function optionKey(foods) {
  return foods
    .map(({ candidateId, servings }) => candidateId + '=' + servings)
    .sort()
    .join('|')
}

function mealOptions(candidates, desired, profile, previouslyUsed, category) {
  const sorted = candidates
    .map((candidate) => ({ ...candidate, servings: 1 }))
    .sort(
      (a, b) =>
        optionScore([a], desired, profile, previouslyUsed) -
        optionScore([b], desired, profile, previouslyUsed),
    )

  const preferred = [
    ...sorted.filter((candidate) => isPrimaryFood(candidate.food, category)).slice(0, 10),
    ...sorted.filter((candidate) => foodRole(candidate.food) === 'starch').slice(0, 7),
    ...sorted.filter((candidate) => foodRole(candidate.food) === 'produce').slice(0, 7),
    ...sorted,
  ]
  const ranked = [
    ...new Map(preferred.map((candidate) => [candidate.candidateId, candidate])).values(),
  ].slice(0, 24)
  let beam = [{ foods: [], score: Infinity }]
  const all = []
  for (let depth = 0; depth < 3; depth++) {
    const next = new Map()
    for (const previous of beam) {
      for (const candidate of ranked) {
        if (depth === 0 && !isPrimaryFood(candidate.food, category)) continue
        if (previous.foods.some((food) => food.candidateId === candidate.candidateId)) continue
        const portions = candidate.food.dining.publishedNutrition.some(
          (row) => row.id === 'servingSize',
        )
          ? PORTIONS
          : [1]
        for (const servings of portions) {
          const foods = [...previous.foods, { ...candidate, servings }]
          const key = optionKey(foods)
          if (!next.has(key))
            next.set(key, { foods, score: optionScore(foods, desired, profile, previouslyUsed) })
        }
      }
    }
    beam = [...next.values()].sort((a, b) => a.score - b.score).slice(0, 18)
    all.push(...beam)
  }
  const options = []
  const foodSets = new Set()
  for (const choice of all.sort((a, b) => a.score - b.score)) {
    // Alternatives should change foods, not just turn one serving into two.
    const setKey = choice.foods
      .map((food) => food.candidateId)
      .sort()
      .join('|')
    if (foodSets.has(setKey)) continue
    foodSets.add(setKey)
    options.push({
      id: 'option-' + options.length,
      foods: choice.foods,
      reason: 'Selected from the published menu to fit your remaining nutrition goals.',
    })
    if (options.length === 4) break
  }
  return options
}

/** Menus, eligibility, quantities and time windows remain authoritative outside the language model. */
export function preparePlan(raw, menu, { now = new Date() } = {}) {
  const context = normalizePlanningContext(raw)
  if (menu.date !== context.date || menu.school.id !== context.schoolId) {
    throw new Error('The dining menu does not match the requested date and school.')
  }
  const goals = getNutrientGoals(context.profile, personalizedGoals)
  const intake = summarizeFoodLog(context.logs)
  const remaining = Object.fromEntries(
    Object.entries(goals).map(([key, value]) => [
      key,
      value === null ? null : Math.max(0, value - (intake.totals[key] ?? 0)),
    ]),
  )
  // Fixed locale on purpose: the parts are parsed, not displayed (see locale.js).
  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: menu.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const today = ['year', 'month', 'day']
    .map((type) => dateParts.find((part) => part.type === type).value)
    .join('-')
  const currentMinute =
    context.date > today ? 0 : context.date < today ? 1440 : campusMinute(now, menu.timezone)
  const warnings = []
  if (menu.stale)
    warnings.push(
      'This is the last saved menu for this date; the live menu could not be refreshed.',
    )
  if (context.logs.some((entry) => !MACROS.every((key) => Object.hasOwn(entry.nutrients, key)))) {
    warnings.push('Some logged nutrition is unknown. The remaining targets use known amounts only.')
  }
  const slots = []
  const reserved = []
  const usedCategories = new Set()
  for (const period of menu.meals) {
    const category = mealCategory(period.name)
    if (!category || usedCategories.has(category)) continue
    if (context.logs.some((entry) => entry.meal === category)) continue
    const sourceHours =
      period.hours?.trim() ||
      menu.hours?.daily?.find((row) => row.name.toLowerCase() === period.name.toLowerCase())?.hours
    const window = serviceWindow(sourceHours)
    if (!window) {
      warnings.push(period.name + ': published service hours could not be verified.')
      continue
    }
    if (window.end <= currentMinute) continue
    const timing = mealTimeWindows(
      window,
      context.events,
      context.date,
      context.settings,
      currentMinute,
      reserved,
    )
    const free = { start: timing.segments[0].start, end: timing.segments.at(-1).end }
    const timingConflict = timing.status === 'conflict' || timing.status === 'short'
    if (timing.status === 'conflict') {
      warnings.push(
        period.name +
          ': no eating window is free during service. The proposed meal overlaps your schedule; adjust your plans before going.',
      )
    } else if (timing.status === 'short') {
      warnings.push(
        period.name +
          ': only a shorter eating window is free. Only the nonconflicting portions are shown.',
      )
    } else if (timing.status === 'split') {
      warnings.push(
        period.name +
          ': eating time is split around your schedule. Only the nonconflicting portions are shown.',
      )
    }
    const candidates = []
    const seen = new Set()
    for (const station of period.stations) {
      for (const item of station.items) {
        if (!eligibleFood(item, context.profile).eligible) continue
        const candidateId = JSON.stringify([period.id, station.id, item.id])
        if (seen.has(candidateId)) continue
        seen.add(candidateId)
        const food = foodFromDining(item, menu, period, station)
        if (
          mealBuildingFood(food, category) &&
          !Object.keys(
            validateFoodEntry({
              ...food,
              date: context.date,
              meal: category,
              servings: 1,
            }),
          ).length
        )
          candidates.push({ candidateId, food })
      }
    }
    if (!candidates.some((item) => isPrimaryFood(item.food, category))) {
      warnings.push(period.name + ': no verified matching main-meal foods are available.')
      continue
    }
    slots.push({
      id: period.id,
      category,
      name: period.name,
      time: minuteClock(free.start),
      endTime: minuteClock(free.end),
      endMinute: free.end,
      timingConflict,
      timingStatus: timing.status,
      timeSegments: timing.segments,
      hours: sourceHours,
      candidates,
    })
    if (timing.status !== 'conflict') reserved.push(...timing.segments)
    usedCategories.add(category)
    if (slots.length === 4) break
  }
  const usedFoods = new Set()
  const kept = new Map(context.keptMeals.map((meal) => [meal.periodId, meal]))
  const meals = []
  let budget = { ...remaining }
  for (const [index, slot] of slots.entries()) {
    const count = slots.length - index
    const desired = Object.fromEntries(
      Object.entries(budget).map(([key, value]) => [
        key,
        value === null ? null : round(value / count),
      ]),
    )
    const shareCap = slot.category === 'snacks' ? 0.15 : slot.category === 'breakfast' ? 0.3 : 0.4
    for (const key of MACROS) desired[key] = Math.min(desired[key], goals[key] * shareCap)
    // Avoid turning an already-met target into a recommendation to skip eating.
    if (desired.calories < 150) {
      for (const key of MACROS) desired[key] = goals[key] / 4
    }
    const options = mealOptions(slot.candidates, desired, context.profile, usedFoods, slot.category)
    if (!options.length) continue
    let chosen = options[0]
    let isKept = false
    const keep = kept.get(slot.id)
    if (keep) {
      const seen = new Set()
      const foods = keep.foods.map((selection) => {
        const found = slot.candidates.find(
          (candidate) => candidate.candidateId === selection.candidateId,
        )
        if (!found || seen.has(selection.candidateId)) return null
        seen.add(selection.candidateId)
        return { ...found, servings: selection.servings }
      })
      if (foods.every(Boolean)) {
        chosen = {
          id: 'kept',
          foods,
          reason: 'A meal you chose to keep, checked against the published menu.',
        }
        isKept = true
      } else {
        warnings.push(
          slot.name + ': the kept meal is no longer eligible; a fresh option was selected.',
        )
      }
      kept.delete(slot.id)
    }
    const { candidates: available, ...details } = slot
    meals.push({
      ...details,
      optionId: chosen.id,
      foods: chosen.foods,
      reason: chosen.reason,
      kept: isKept,
      alternatives: options.filter((option) => optionKey(option.foods) !== optionKey(chosen.foods)),
      options,
      candidateCount: available.length,
    })
    const summary = optionTotals(chosen.foods)
    for (const key of Object.keys(budget)) {
      if (budget[key] === null) continue
      // Reserve the meal's target share for unknown amounts instead of overfeeding the next meal.
      // This allocation is planning guidance only; it is never reported as nutrition consumed.
      const known = summary.totals[key] ?? 0
      const allocation =
        summary.knownCounts[key] === chosen.foods.length
          ? known
          : Math.max(known, desired[key] ?? 0)
      budget[key] = Math.max(0, budget[key] - allocation)
    }
    for (const food of chosen.foods) usedFoods.add(food.food.dining.itemId)
  }
  if (kept.size)
    warnings.push(
      'Some kept meals are logged, past service, or no longer available and were omitted.',
    )
  const published = menu.meals.some((period) =>
    period.stations.some((station) => station.items.length > 0),
  )
  // Without a menu the plan's own message says why (`published`, `closed` below).
  if (!meals.length && published)
    warnings.push(
      'No remaining meals can be planned from the selected date’s published menu and your schedule. You can browse dining or log food manually.',
    )
  if (
    context.profile.restrictions.length ||
    ['halal', 'kosher', 'paleo', 'pescatarian'].includes(context.profile.dietPreference)
  ) {
    warnings.push(
      'Automatic suggestions require published dietary labels. Missing labels can limit your options; ask dining staff to verify preparation and cross-contact.',
    )
  }
  return {
    context,
    contextKey: planningContextKey(context),
    goals,
    remaining,
    intake,
    meals,
    warnings,
    menu: {
      date: menu.date,
      school: menu.school,
      cafe: menu.cafe,
      sourceUrl: menu.sourceUrl,
      fetchedAt: menu.fetchedAt,
      stale: menu.stale,
      signature: menuSignature(menu),
      timezone: menu.timezone,
      // Optional: plans saved before 2026-12-21 have neither.
      published,
      closed: published ? null : closedPeriod(menu),
    },
  }
}

export function aiPlanningContext(prepared) {
  return {
    targets: prepared.goals,
    knownRemaining: prepared.remaining,
    keptMeals: prepared.meals
      .filter((meal) => meal.kept)
      .map((meal) => ({ name: meal.name, knownNutrition: optionTotals(meal.foods).totals })),
    preferences: {
      diet: prepared.context.profile.dietPreference,
      focus: prepared.context.profile.focus,
    },
    meals: prepared.meals
      .filter((meal) => !meal.kept)
      .map((meal) => ({
        periodId: meal.id,
        name: meal.name,
        time: meal.timingConflict ? null : meal.time,
        timingConflict: meal.timingConflict,
        options: meal.options.map((option) => ({
          optionId: option.id,
          foods: option.foods.map(({ food, servings }) => ({
            name: food.name.slice(0, 200),
            servings,
            serving: food.serving,
            nutrients: food.nutrients,
          })),
          knownNutrition: optionTotals(option.foods).totals,
        })),
      })),
  }
}

export function applyAISelections(prepared, response) {
  const expected = prepared.meals.filter((meal) => !meal.kept)
  if (
    !response ||
    !Array.isArray(response.selections) ||
    response.selections.length !== expected.length
  ) {
    throw new Error('Incomplete AI selections')
  }
  const seen = new Set()
  const selections = new Map()
  for (const selection of response.selections) {
    const meal = expected.find((item) => item.id === selection.periodId)
    const option = meal?.options.find((item) => item.id === selection.optionId)
    if (
      !option ||
      seen.has(meal.id) ||
      typeof selection.reason !== 'string' ||
      !selection.reason.trim() ||
      selection.reason.length > 300
    )
      throw new Error('Invalid AI selection')
    seen.add(meal.id)
    selections.set(meal.id, { ...option, reason: selection.reason.trim() })
  }
  return prepared.meals.map((meal) => {
    const selection = selections.get(meal.id)
    if (!selection) return meal
    return {
      ...meal,
      optionId: selection.id,
      foods: selection.foods,
      reason: selection.reason,
      alternatives: meal.options.filter((option) => option.id !== selection.id),
    }
  })
}

export function finishPlan(
  prepared,
  { id, now = new Date(), mode = 'rules', notice = '', meals = prepared.meals } = {},
) {
  const selected = meals.map((meal) => {
    const { options, candidateCount, ...publicMeal } = meal
    void options
    void candidateCount
    return publicMeal
  })
  const planned = optionTotals(selected.flatMap((meal) => meal.foods))
  const projected = summarizeFoodLog([
    ...prepared.context.logs,
    ...selected.flatMap((meal) =>
      meal.foods.map(({ food, servings }) => ({ nutrients: food.nutrients, servings })),
    ),
  ])
  const warnings = [...prepared.warnings]
  if (
    selected.some((meal) =>
      meal.foods.some(({ food }) => !MACROS.every((key) => Object.hasOwn(food.nutrients, key))),
    )
  ) {
    warnings.push(
      'Some planned nutrition is not published. Displayed amounts include known values only.',
    )
  }
  if (
    selected.length &&
    projected.knownCounts.calories === projected.count &&
    Math.abs((projected.totals.calories ?? 0) - prepared.goals.calories) >
      prepared.goals.calories * 0.15
  ) {
    warnings.push(
      'Available foods and practical portions leave a gap from your daily calorie target. Review the plan and add or adjust food as needed.',
    )
  }
  return {
    version: 1,
    id,
    date: prepared.context.date,
    schoolId: prepared.context.schoolId,
    settings: prepared.context.settings,
    generatedAt: now.toISOString(),
    contextKey: prepared.contextKey,
    mode,
    notice,
    warnings,
    goals: prepared.goals,
    intake: prepared.intake,
    planned,
    projected,
    menu: prepared.menu,
    meals: selected,
  }
}

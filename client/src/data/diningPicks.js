import { diningNutrients } from '../../../shared/foodLog.js'
import { eligibleFood, mealCategory } from '../../../shared/planningEligibility.js'
import { foodRole } from '../../../shared/planningFoodRoles.js'

// A single meal rarely needs more than this, even with a big day left.
const MAX_MEAL_CALORIES = 1000
// Below this there is no real meal left to suggest.
const MIN_MEAL_CALORIES = 200
// Foods smaller than this are toppings and sides (salad-bar tuna, a scoop of
// tofu), not something to build a meal on; checked against real menus.
const MIN_FOOD_CALORIES = 200
// "The most protein for the calories" should mean real protein: below 15% of
// calories (200 kcal of pork sausage with 5 g) a food is not a protein pick.
const MIN_PROTEIN_SHARE = 0.15
const MAIN_MEALS = ['breakfast', 'lunch', 'dinner']

/** This meal and the main meals after it today: they share the calories left. */
export function mealsLeftFrom(mealName) {
  const index = MAIN_MEALS.indexOf(mealCategory(mealName))
  return index === -1 ? 1 : MAIN_MEALS.length - index
}

/**
 * The foods at one meal that give the most protein for their calories, among
 * those that fit this meal's share of the calories left today. Only main dishes
 * and proteins count (not desserts, drinks or sauces), only foods with published
 * calories and protein, and with a diet or allergy only foods whose labels show
 * they fit (the planner's rule, which never trusts a missing ingredient).
 */
export function diningPicks(meal, { caloriesLeft, mealsLeft, profile, limit = 3 }) {
  const budget = Math.round(Math.min(caloriesLeft / Math.max(mealsLeft, 1), MAX_MEAL_CALORIES))
  if (!(budget >= MIN_MEAL_CALORIES)) return { budget, picks: [] }
  const diet = {
    dietPreference: profile?.dietPreference || 'omnivore',
    restrictions: profile?.restrictions ?? [],
  }
  const seen = new Set()
  const picks = []
  for (const station of meal.stations) {
    for (const item of station.items) {
      const { calories, protein } = diningNutrients(item)
      if (!(calories >= MIN_FOOD_CALORIES && calories <= budget)) continue
      if (!((protein * 4) / calories >= MIN_PROTEIN_SHARE)) continue
      if (!['main', 'protein'].includes(foodRole({ name: item.name, nutrients: { protein } })))
        continue
      if (!eligibleFood(item, diet).eligible) continue
      const name = item.name.trim().toLowerCase()
      if (seen.has(name)) continue
      seen.add(name)
      picks.push({ item, station, calories, protein })
    }
  }
  // Share of calories from protein, highest first. Every pick is within the budget,
  // so on a tie the bigger one (closer to the budget) comes first.
  picks.sort(
    (a, b) =>
      (b.protein * 4) / b.calories - (a.protein * 4) / a.calories || b.calories - a.calories,
  )
  return { budget, picks: picks.slice(0, limit) }
}

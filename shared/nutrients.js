/**
 * Central nutrient registry — the single source of truth for every nutrient
 * tracked on the dashboard.
 *
 * Why this file exists:
 * - The dashboard must show calories + macros + ~29 micronutrients today, and
 *   tomorrow it must show each one next to a *personalized* goal derived from
 *   the user's profile (age, sex, weight, activity, pregnancy, etc.).
 * - If nutrient metadata (ids, labels, units, groups, default goals) lives in
 *   exactly one place, adding a nutrient or re-sourcing goals later is a data
 *   edit here — not a hunt through components.
 *
 * How goals resolve (already wired):
 * 1. `NUTRIENTS` / `NUTRIENT_GROUPS` describe *what* we track (stable `id`s
 *    the API and MongoDB documents should reuse as field names).
 * 2. `getNutrientGoals(profile, getGoals)` resolves *how much* the current
 *    user needs. Callers pass `personalizedGoals` from data/requirements.js
 *    (DRI / RDA tables by age + sex, diet + focus adjustments); with no
 *    saved profile every nutrient falls back to its `defaultGoal`.
 *    Injection (not an import) keeps the requirements engine decoupled so
 *    there is no nutrients <-> requirements import cycle.
 * 3. `buildNutrientSections(intake, profile, groupIds, getGoals)` joins
 *    consumed totals + goals + metadata into the render-ready shape the
 *    dashboard components consume.
 * 4. Food-log entries should sum into the same `intake` shape:
 *    `{ [nutrientId]: number }` in the unit listed in `NUTRIENTS[id].unit`.
 *
 * Units follow FDA Daily Values / NIH ODS conventions (mg, mcg, g, kcal).
 * `defaultGoal: null` means "no established Daily Value" (e.g. sulfur) — the
 * UI renders the intake without a progress bar instead of inventing a target.
 */

/** Micronutrient group ids, in the display order used on the dashboard. */
export const MICRONUTRIENT_GROUP_IDS = [
  'waterSoluble',
  'fatSoluble',
  'macrominerals',
  'traceMinerals',
]

/**
 * Display groups. `id` must match `NUTRIENTS[*].group`.
 * Keep `description` short — it renders as helper text under each group.
 */
export const NUTRIENT_GROUPS = [
  { id: 'energy', title: 'Energy', description: 'Total energy consumed today.' },
  {
    id: 'macros',
    title: 'Macronutrients',
    description: 'Protein, carbs, and fat driving calories.',
  },
  {
    id: 'waterSoluble',
    title: 'Water-Soluble Vitamins',
    description: 'B-complex + vitamin C. Not stored long-term; need steady intake.',
  },
  {
    id: 'fatSoluble',
    title: 'Fat-Soluble Vitamins',
    description: 'A, D, E, K. Absorbed with fat and stored in tissue.',
  },
  {
    id: 'macrominerals',
    title: 'Macrominerals',
    description: 'Needed in larger amounts (100+ mg/day).',
  },
  {
    id: 'traceMinerals',
    title: 'Trace Minerals',
    description: 'Needed in small amounts; still essential.',
  },
]

/**
 * Every tracked nutrient, keyed by its stable id.
 *
 * Fields:
 * - `label`: full display name, e.g. "Vitamin B1 (Thiamin)".
 * - `group`: one of `NUTRIENT_GROUPS[*].id`.
 * - `unit`: 'kcal' | 'g' | 'mg' | 'mcg'.
 * - `defaultGoal`: general-adult daily target in `unit` (mostly FDA Daily
 *   Values). `null` = no established target.
 * - `goalNote`: shown in tooltips / future profile UI when relevant.
 */
export const NUTRIENTS = {
  calories: {
    id: 'calories',
    label: 'Calories',
    group: 'energy',
    unit: 'kcal',
    defaultGoal: 2200,
    goalNote: 'Placeholder general target; replaced by profile TDEE later.',
  },
  protein: {
    id: 'protein',
    label: 'Protein',
    group: 'macros',
    unit: 'g',
    defaultGoal: 120,
    goalNote: 'Placeholder; later derived from body weight + activity.',
  },
  carbs: {
    id: 'carbs',
    label: 'Carbs',
    group: 'macros',
    unit: 'g',
    defaultGoal: 275,
    goalNote: 'Placeholder; later derived from calorie budget.',
  },
  fat: {
    id: 'fat',
    label: 'Fat',
    group: 'macros',
    unit: 'g',
    defaultGoal: 73,
    goalNote: 'Placeholder; later derived from calorie budget.',
  },
  vitaminB1: {
    id: 'vitaminB1',
    label: 'Vitamin B1 (Thiamin)',
    group: 'waterSoluble',
    unit: 'mg',
    defaultGoal: 1.2,
  },
  vitaminB2: {
    id: 'vitaminB2',
    label: 'Vitamin B2 (Riboflavin)',
    group: 'waterSoluble',
    unit: 'mg',
    defaultGoal: 1.3,
  },
  vitaminB3: {
    id: 'vitaminB3',
    label: 'Vitamin B3 (Niacin)',
    group: 'waterSoluble',
    unit: 'mg',
    defaultGoal: 16,
    goalNote: 'mg niacin equivalents (NE).',
  },
  vitaminB5: {
    id: 'vitaminB5',
    label: 'Vitamin B5 (Pantothenic acid)',
    group: 'waterSoluble',
    unit: 'mg',
    defaultGoal: 5,
  },
  vitaminB6: {
    id: 'vitaminB6',
    label: 'Vitamin B6 (Pyridoxine)',
    group: 'waterSoluble',
    unit: 'mg',
    defaultGoal: 1.7,
  },
  vitaminB7: {
    id: 'vitaminB7',
    label: 'Vitamin B7 (Biotin)',
    group: 'waterSoluble',
    unit: 'mcg',
    defaultGoal: 30,
  },
  vitaminB9: {
    id: 'vitaminB9',
    label: 'Vitamin B9 (Folate / Folic acid)',
    group: 'waterSoluble',
    unit: 'mcg',
    defaultGoal: 400,
    goalNote: 'mcg dietary folate equivalents (DFE).',
  },
  vitaminB12: {
    id: 'vitaminB12',
    label: 'Vitamin B12 (Cobalamin)',
    group: 'waterSoluble',
    unit: 'mcg',
    defaultGoal: 2.4,
  },
  vitaminC: {
    id: 'vitaminC',
    label: 'Vitamin C (Ascorbic acid)',
    group: 'waterSoluble',
    unit: 'mg',
    defaultGoal: 90,
  },
  vitaminA: {
    id: 'vitaminA',
    label: 'Vitamin A (Retinol / Carotenoids)',
    group: 'fatSoluble',
    unit: 'mcg',
    defaultGoal: 900,
    goalNote: 'mcg retinol activity equivalents (RAE).',
  },
  vitaminD: {
    id: 'vitaminD',
    label: 'Vitamin D (Calciferol)',
    group: 'fatSoluble',
    unit: 'mcg',
    defaultGoal: 20,
    goalNote: 'FDA Daily Value.',
  },
  vitaminE: {
    id: 'vitaminE',
    label: 'Vitamin E (Tocopherol)',
    group: 'fatSoluble',
    unit: 'mg',
    defaultGoal: 15,
    goalNote: 'mg alpha-tocopherol.',
  },
  vitaminK: {
    id: 'vitaminK',
    label: 'Vitamin K (Phylloquinone / Menaquinone)',
    group: 'fatSoluble',
    unit: 'mcg',
    defaultGoal: 120,
  },
  calcium: {
    id: 'calcium',
    label: 'Calcium',
    group: 'macrominerals',
    unit: 'mg',
    defaultGoal: 1300,
  },
  phosphorus: {
    id: 'phosphorus',
    label: 'Phosphorus',
    group: 'macrominerals',
    unit: 'mg',
    defaultGoal: 1250,
  },
  magnesium: {
    id: 'magnesium',
    label: 'Magnesium',
    group: 'macrominerals',
    unit: 'mg',
    defaultGoal: 420,
  },
  sodium: {
    id: 'sodium',
    label: 'Sodium',
    group: 'macrominerals',
    unit: 'mg',
    defaultGoal: 2300,
    goalNote: 'Daily Value upper-limit style target.',
  },
  potassium: {
    id: 'potassium',
    label: 'Potassium',
    group: 'macrominerals',
    unit: 'mg',
    defaultGoal: 4700,
  },
  chloride: {
    id: 'chloride',
    label: 'Chloride',
    group: 'macrominerals',
    unit: 'mg',
    defaultGoal: 2300,
  },
  sulfur: {
    id: 'sulfur',
    label: 'Sulfur',
    group: 'macrominerals',
    unit: 'mg',
    defaultGoal: null,
    goalNote: 'No established Daily Value; met via protein.',
  },
  iron: {
    id: 'iron',
    label: 'Iron',
    group: 'traceMinerals',
    unit: 'mg',
    defaultGoal: 18,
  },
  zinc: {
    id: 'zinc',
    label: 'Zinc',
    group: 'traceMinerals',
    unit: 'mg',
    defaultGoal: 11,
  },
  iodine: {
    id: 'iodine',
    label: 'Iodine',
    group: 'traceMinerals',
    unit: 'mcg',
    defaultGoal: 150,
  },
  selenium: {
    id: 'selenium',
    label: 'Selenium',
    group: 'traceMinerals',
    unit: 'mcg',
    defaultGoal: 55,
  },
  copper: {
    id: 'copper',
    label: 'Copper',
    group: 'traceMinerals',
    unit: 'mg',
    defaultGoal: 0.9,
  },
  manganese: {
    id: 'manganese',
    label: 'Manganese',
    group: 'traceMinerals',
    unit: 'mg',
    defaultGoal: 2.3,
  },
  fluoride: {
    id: 'fluoride',
    label: 'Fluoride',
    group: 'traceMinerals',
    unit: 'mg',
    defaultGoal: 4,
    goalNote: 'Adequate Intake for adult men.',
  },
  chromium: {
    id: 'chromium',
    label: 'Chromium',
    group: 'traceMinerals',
    unit: 'mcg',
    defaultGoal: 35,
  },
  molybdenum: {
    id: 'molybdenum',
    label: 'Molybdenum',
    group: 'traceMinerals',
    unit: 'mcg',
    defaultGoal: 45,
  },
}

/** Ordered list of nutrient definitions; useful for iteration / validation. */
export const NUTRIENT_LIST = Object.values(NUTRIENTS)

/**
 * Resolves the goal map. `getGoals` is injected by the caller so this data
 * module never imports the requirements engine directly (no cycles):
 * pass `personalizedGoals` from data/requirements.js when a real profile
 * exists, otherwise goals fall back to each nutrient's defaultGoal.
 */
export function getNutrientGoals(profile = null, getGoals = null) {
  const fallback = {}
  for (const n of NUTRIENT_LIST) fallback[n.id] = n.defaultGoal
  if (profile === null || profile === undefined) return fallback
  if (typeof getGoals !== 'function') return fallback
  return getGoals(profile, fallback)
}
export function getProgressFraction(value, goal) {
  if (!Number.isFinite(value) || !Number.isFinite(goal) || goal <= 0) return 0
  if (value <= 0) return 0
  return Math.min(value / goal, 1)
}
export function buildNutrientSections(
  intake = {},
  profile = null,
  groupIds = MICRONUTRIENT_GROUP_IDS,
  getGoals = null,
) {
  const goals = getNutrientGoals(profile, getGoals)
  return groupIds.map((groupId) => {
    const group = NUTRIENT_GROUPS.find((g) => g.id === groupId)
    const items = NUTRIENT_LIST.filter((n) => n.group === groupId).map((n) => ({
      ...n,
      value: Number.isFinite(intake[n.id]) ? intake[n.id] : 0,
      goal: goals[n.id] ?? null,
    }))
    return { id: group.id, title: group.title, description: group.description, items }
  })
}

export function buildMacroSections(intake = {}, profile = null, getGoals = null) {
  return buildNutrientSections(intake, profile, ['energy', 'macros'], getGoals)
}

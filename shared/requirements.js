/**
 * Personalized daily goals engine — pure functions, no React.
 *
 * NOTE: this module intentionally does NOT import from nutrients.js.
 * nutrients.js receives `personalizedGoals` by injection, so importing back
 * would create a circular dependency. Callers pass `fallbackGoals` in.
 *
 * Energy model (current best practice for a college population):
 * - Base: Mifflin-St Jeor BMR (men 10w + 6.25h - 5a + 5,
 *   women 10w + 6.25h - 5a - 161).
 * - TDEE = BMR x activity multiplier (1.2 / 1.375 / 1.55 / 1.725 / 1.9),
 *   cross-checked against the IOM EER equations (reported as `eer` in
 *   `energyBreakdown`).
 * - Goal adjustment: maintain +0, lose -500, gain +300, with a 1200/1500
 *   kcal safety floor.
 * - Protein: RDA 0.8 g/kg, 1.2 g/kg when very/extra active, 1.6 g/kg on
 *   high-protein focus, vegetarian 1.0 / vegan 0.9 floors, keto capped at
 *   1.2 g/kg; capped at 35% of calories (AMDR, keto/low-carb exempt).
 * - Carbs/fat: protein calories first, then the focus sets the fat share
 *   (balanced 30%, lower-carb 40%, lower-fat 20%, keto 70%,
 *   Mediterranean 35%); clamped to AMDR (keto/low-carb exempt).
 * - Micros: NIH ODS / IOM DRI tables by age + sex bands with vegan /
 *   vegetarian / flexitarian iron (1.8x veg, 1.4x flex) + zinc (1.5x veg)
 *   bumps and a low-sodium 1500 mg cap.
 */
import { ACTIVITY_LEVELS, normalizeProfile } from './profile.js'

const GOAL_ADJUSTMENT = { maintain: 0, lose: -500, gain: 300 }

/** Pick the DRI age band. College users land in 19-30. */
export function ageBand(age) {
  const a = Number(age)
  if (!Number.isFinite(a)) return '19-30'
  if (a <= 18) return '14-18'
  if (a <= 30) return '19-30'
  if (a <= 50) return '31-50'
  return '51+'
}

/** Mifflin-St Jeor BMR. Null when any input is missing. */
export function estimateBMR({ sex, weightKg, heightCm, age }) {
  const w = Number(weightKg)
  const h = Number(heightCm)
  const a = Number(age)
  if (!Number.isFinite(w) || !Number.isFinite(h) || !Number.isFinite(a)) return null
  if (w <= 0 || h <= 0 || a <= 0) return null
  const base = 10 * w + 6.25 * h - 5 * a
  if (sex === 'male') return base + 5
  if (sex === 'female') return base - 161
  // "Prefer not to say": the average of the two equations (plan task H8).
  if (sex === 'unspecified') return base - 78
  return null
}

export function activityFactor(level) {
  const found = ACTIVITY_LEVELS.find((a) => a.value === level)
  return found ? found.factor : 1.55
}

/**
 * IOM Estimated Energy Requirement (cross-check only): adult 19+
 * equations take height in METERS; teens 14-18 use the boy/girl
 * equations. Null when any input is missing.
 */
export function estimateEER(profile) {
  const p = normalizeProfile(profile)
  if (p.sex === 'unspecified') {
    const female = estimateEER({ ...p, sex: 'female' })
    const male = estimateEER({ ...p, sex: 'male' })
    return female === null || male === null ? null : Math.round((female + male) / 2)
  }
  const w = Number(p.weightKg)
  const hCm = Number(p.heightCm)
  const a = Number(p.age)
  if (!Number.isFinite(w) || !Number.isFinite(hCm) || !Number.isFinite(a)) return null
  if (w <= 0 || hCm <= 0 || a <= 0) return null
  const h = hCm / 100
  const paBySex =
    p.activityLevel === 'sedentary'
      ? 1.0
      : p.activityLevel === 'light'
        ? p.sex === 'male'
          ? 1.11
          : 1.12
        : p.activityLevel === 'moderate'
          ? p.sex === 'male'
            ? 1.25
            : 1.27
          : p.sex === 'male'
            ? 1.48
            : 1.45
  if (p.sex === 'male') {
    if (a <= 18) return Math.round(88.5 - 61.9 * a + paBySex * (26.7 * w + 903 * h))
    return Math.round(662 - 9.53 * a + paBySex * (15.91 * w + 539.6 * h))
  }
  if (p.sex === 'female') {
    if (a <= 18) return Math.round(135.3 - 30.8 * a + paBySex * (10 * w + 934 * h))
    return Math.round(354 - 6.91 * a + paBySex * (9.36 * w + 726 * h))
  }
  return null
}

/** Calorie target: Mifflin BMR x activity + goal adjustment, floored. */
export function estimateTDEE(profile) {
  const p = normalizeProfile(profile)
  const bmr = estimateBMR(p)
  if (bmr === null) return null
  const tdee = bmr * activityFactor(p.activityLevel)
  const adjusted = tdee + (GOAL_ADJUSTMENT[p.goal] ?? 0)
  const floor = p.sex === 'female' ? 1200 : p.sex === 'male' ? 1500 : 1350
  return Math.round(Math.max(adjusted, floor))
}

/** Protein g/day from weight, activity, diet pattern, and focus. */
export function proteinTargetG(profile, calorieGoal) {
  const p = normalizeProfile(profile)
  const w = Number(p.weightKg)
  if (!Number.isFinite(w) || w <= 0) return null
  let rate = 0.8
  if (p.activityLevel === 'very' || p.activityLevel === 'extra') rate = 1.2
  if (p.dietPreference === 'vegetarian' || p.dietPreference === 'mediterranean') {
    rate = Math.max(rate, 1.0)
  }
  if (p.dietPreference === 'vegan') rate = Math.max(rate, 0.9)
  if (p.dietPreference === 'keto') rate = Math.min(Math.max(rate, 1.0), 1.2)
  if (p.focus === 'highProtein') rate = Math.max(rate, 1.6)
  let grams = rate * w
  const capShare = p.dietPreference === 'keto' || p.focus === 'lowCarb' ? 0.25 : 0.35
  if (Number.isFinite(calorieGoal) && calorieGoal > 0) {
    grams = Math.min(grams, (calorieGoal * capShare) / 4)
  }
  return Math.round(grams)
}

/**
 * Fat + carb grams from the calorie budget after protein.
 * Focus sets the fat share; keto/mediterranean intentionally sit outside
 * the standard AMDR fat range (documented, not clamped away).
 */
export function macroTargetsG(profile, calorieGoal) {
  const protein = proteinTargetG(profile, calorieGoal)
  if (!Number.isFinite(calorieGoal) || calorieGoal <= 0 || protein === null) {
    return { protein, fat: null, carbs: null }
  }
  const isKeto = profile?.dietPreference === 'keto' || profile?.focus === 'lowCarb'
  const isLowFat = profile?.focus === 'lowFat'
  const isMed = profile?.dietPreference === 'mediterranean'
  let fatShare = 0.3
  if (isKeto) fatShare = profile?.dietPreference === 'keto' ? 0.7 : 0.4
  else if (isLowFat) fatShare = 0.2
  else if (isMed) fatShare = 0.35
  const proteinKcal = protein * 4
  let fatKcal = calorieGoal * fatShare
  if (!isKeto) {
    fatKcal = Math.min(Math.max(fatKcal, calorieGoal * 0.2), calorieGoal * 0.35)
  }
  fatKcal = Math.min(fatKcal, Math.max(calorieGoal - proteinKcal, 0))
  const fat = Math.round(fatKcal / 9)
  const carbs = Math.max(Math.round((calorieGoal - proteinKcal - fat * 9) / 4), 0)
  return { protein, fat, carbs }
}

/**
 * DRI table lookup helper: `table` maps nutrient id -> { band: value }.
 * Falls back to the 19-30 column, then to the passed fallbackGoals map.
 */
function dri(table, band, fallbackGoals = {}, fallbackBand = '19-30') {
  const out = {}
  for (const [id, bands] of Object.entries(table)) {
    out[id] = bands[band] ?? bands[fallbackBand] ?? fallbackGoals[id] ?? null
  }
  return out
}

const FEMALE_MICROS = {
  vitaminB1: { '14-18': 1.0, '19-30': 1.1, '31-50': 1.1, '51+': 1.1 },
  vitaminB2: { '14-18': 1.0, '19-30': 1.1, '31-50': 1.1, '51+': 1.1 },
  vitaminB3: { '14-18': 14, '19-30': 14, '31-50': 14, '51+': 14 },
  vitaminB5: { '14-18': 5, '19-30': 5, '31-50': 5, '51+': 5 },
  vitaminB6: { '14-18': 1.2, '19-30': 1.3, '31-50': 1.3, '51+': 1.5 },
  vitaminB7: { '14-18': 25, '19-30': 30, '31-50': 30, '51+': 30 },
  vitaminB9: { '14-18': 400, '19-30': 400, '31-50': 400, '51+': 400 },
  vitaminB12: { '14-18': 2.4, '19-30': 2.4, '31-50': 2.4, '51+': 2.4 },
  vitaminC: { '14-18': 65, '19-30': 75, '31-50': 75, '51+': 75 },
  vitaminA: { '14-18': 700, '19-30': 700, '31-50': 700, '51+': 700 },
  vitaminD: { '14-18': 15, '19-30': 15, '31-50': 15, '51+': 20 },
  vitaminE: { '14-18': 15, '19-30': 15, '31-50': 15, '51+': 15 },
  vitaminK: { '14-18': 75, '19-30': 90, '31-50': 90, '51+': 90 },
  calcium: { '14-18': 1300, '19-30': 1000, '31-50': 1000, '51+': 1200 },
  phosphorus: { '14-18': 1250, '19-30': 700, '31-50': 700, '51+': 700 },
  magnesium: { '14-18': 360, '19-30': 310, '31-50': 320, '51+': 320 },
  sodium: { '14-18': 2300, '19-30': 2300, '31-50': 2300, '51+': 2300 },
  potassium: { '14-18': 2600, '19-30': 2600, '31-50': 2600, '51+': 2600 },
  chloride: { '14-18': 2300, '19-30': 2300, '31-50': 2300, '51+': 2300 },
  iron: { '14-18': 15, '19-30': 18, '31-50': 18, '51+': 8 },
  zinc: { '14-18': 9, '19-30': 8, '31-50': 8, '51+': 8 },
  iodine: { '14-18': 150, '19-30': 150, '31-50': 150, '51+': 150 },
  selenium: { '14-18': 55, '19-30': 55, '31-50': 55, '51+': 55 },
  copper: { '14-18': 0.89, '19-30': 0.9, '31-50': 0.9, '51+': 0.9 },
  manganese: { '14-18': 1.6, '19-30': 1.8, '31-50': 1.8, '51+': 1.8 },
  fluoride: { '14-18': 3, '19-30': 3, '31-50': 3, '51+': 3 },
  chromium: { '14-18': 24, '19-30': 25, '31-50': 25, '51+': 20 },
  molybdenum: { '14-18': 43, '19-30': 45, '31-50': 45, '51+': 45 },
}

const MALE_MICROS = {
  vitaminB1: { '14-18': 1.2, '19-30': 1.2, '31-50': 1.2, '51+': 1.2 },
  vitaminB2: { '14-18': 1.3, '19-30': 1.3, '31-50': 1.3, '51+': 1.3 },
  vitaminB3: { '14-18': 16, '19-30': 16, '31-50': 16, '51+': 16 },
  vitaminB5: { '14-18': 5, '19-30': 5, '31-50': 5, '51+': 5 },
  vitaminB6: { '14-18': 1.3, '19-30': 1.3, '31-50': 1.3, '51+': 1.7 },
  vitaminB7: { '14-18': 25, '19-30': 30, '31-50': 30, '51+': 30 },
  vitaminB9: { '14-18': 400, '19-30': 400, '31-50': 400, '51+': 400 },
  vitaminB12: { '14-18': 2.4, '19-30': 2.4, '31-50': 2.4, '51+': 2.4 },
  vitaminC: { '14-18': 75, '19-30': 90, '31-50': 90, '51+': 90 },
  vitaminA: { '14-18': 900, '19-30': 900, '31-50': 900, '51+': 900 },
  vitaminD: { '14-18': 15, '19-30': 15, '31-50': 15, '51+': 20 },
  vitaminE: { '14-18': 15, '19-30': 15, '31-50': 15, '51+': 15 },
  vitaminK: { '14-18': 75, '19-30': 120, '31-50': 120, '51+': 120 },
  calcium: { '14-18': 1300, '19-30': 1000, '31-50': 1000, '51+': 1000 },
  phosphorus: { '14-18': 1250, '19-30': 700, '31-50': 700, '51+': 700 },
  magnesium: { '14-18': 410, '19-30': 400, '31-50': 420, '51+': 420 },
  sodium: { '14-18': 2300, '19-30': 2300, '31-50': 2300, '51+': 2300 },
  potassium: { '14-18': 3000, '19-30': 3400, '31-50': 3400, '51+': 3400 },
  chloride: { '14-18': 2300, '19-30': 2300, '31-50': 2300, '51+': 2300 },
  iron: { '14-18': 11, '19-30': 8, '31-50': 8, '51+': 8 },
  zinc: { '14-18': 11, '19-30': 11, '31-50': 11, '51+': 11 },
  iodine: { '14-18': 150, '19-30': 150, '31-50': 150, '51+': 150 },
  selenium: { '14-18': 55, '19-30': 55, '31-50': 55, '51+': 55 },
  copper: { '14-18': 0.89, '19-30': 0.9, '31-50': 0.9, '51+': 0.9 },
  manganese: { '14-18': 2.2, '19-30': 2.3, '31-50': 2.3, '51+': 2.3 },
  fluoride: { '14-18': 3, '19-30': 4, '31-50': 4, '51+': 4 },
  chromium: { '14-18': 33, '19-30': 35, '31-50': 35, '51+': 30 },
  molybdenum: { '14-18': 43, '19-30': 45, '31-50': 45, '51+': 45 },
}

// "Prefer not to say": the average of the female and male tables (plan task H8).
const AVERAGE_MICROS = Object.fromEntries(
  Object.entries(FEMALE_MICROS).map(([id, bands]) => [
    id,
    Object.fromEntries(
      Object.entries(bands).map(([band, value]) => [
        band,
        Math.round(((value + MALE_MICROS[id][band]) / 2) * 100) / 100,
      ]),
    ),
  ]),
)

/** Micronutrient goals by sex + age band, with diet/focus adjustments. */
export function microTargets(profile, fallbackGoals = {}) {
  const p = normalizeProfile(profile)
  const band = ageBand(p.age)
  const table = p.sex === 'male' ? MALE_MICROS : p.sex === 'female' ? FEMALE_MICROS : AVERAGE_MICROS
  const goals = dri(table, band, fallbackGoals)
  goals.sulfur = null
  const vegLike = p.dietPreference === 'vegan' || p.dietPreference === 'vegetarian'
  if (vegLike) {
    if (Number.isFinite(goals.iron)) goals.iron = Math.round(goals.iron * 1.8 * 10) / 10
    if (Number.isFinite(goals.zinc)) goals.zinc = Math.round(goals.zinc * 1.5 * 10) / 10
  } else if (p.dietPreference === 'flexitarian') {
    if (Number.isFinite(goals.iron)) goals.iron = Math.round(goals.iron * 1.4 * 10) / 10
  }
  if (p.focus === 'lowSodium') goals.sodium = 1500
  return goals
}

/**
 * Full goal map for every nutrient id. Personalized when the profile is
 * complete, otherwise each nutrient falls back to `fallbackGoals`
 * (normally the defaultGoal map built by nutrients.js).
 */
export function personalizedGoals(profile, fallbackGoals = {}) {
  const p = normalizeProfile(profile)
  const calories = estimateTDEE(p)
  if (calories === null) return { ...fallbackGoals }
  const macros = macroTargetsG(p, calories)
  const micros = microTargets(p, fallbackGoals)
  return {
    ...fallbackGoals,
    ...micros,
    calories,
    protein: macros.protein ?? fallbackGoals.protein,
    fat: macros.fat ?? fallbackGoals.fat,
    carbs: macros.carbs ?? fallbackGoals.carbs,
  }
}

/**
 * Energy explainer for the Profile preview: BMR, TDEE, IOM cross-check.
 * Returns nulls when the profile is incomplete.
 */
export function energyBreakdown(profile) {
  const p = normalizeProfile(profile)
  const bmr = estimateBMR(p)
  if (bmr === null) {
    return {
      bmr: null,
      tdee: null,
      eer: null,
      adjustment: GOAL_ADJUSTMENT[p.goal] ?? 0,
      calorieGoal: null,
    }
  }
  const tdee = Math.round(bmr * activityFactor(p.activityLevel))
  return {
    bmr: Math.round(bmr),
    tdee,
    eer: estimateEER(p),
    adjustment: GOAL_ADJUSTMENT[p.goal] ?? 0,
    calorieGoal: estimateTDEE(p),
  }
}

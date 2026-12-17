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
 * - TDEE = BMR x activity multiplier (1.2 / 1.375 / 1.55 / 1.725 / 1.9).
 * - Goal adjustment, scaled to the person rather than a fixed 500 kcal: lose
 *   15% of TDEE (at most 500 kcal), gain 10% (200-400 kcal); 1200/1500 kcal
 *   safety floor. Slower changes keep more lean mass (Helms 2014; Iraki 2019).
 * - Protein in g/kg, from current evidence rather than the 0.8 g/kg RDA, which
 *   is a minimum to avoid deficiency:
 *   - by activity 1.0 / 1.2 / 1.4 / 1.6 / 1.6 (ISSN 2017: 1.4-2.0 g/kg for
 *     people who exercise; ACSM/AND/DC 2016: 1.2-2.0 for athletes);
 *   - strength or team-sport training at least 1.6 (Morton 2018 meta-analysis:
 *     gains plateau around 1.6 g/kg), endurance at least 1.4;
 *   - a weight-loss goal at least 1.4, or 1.8-2.0 when training hard, to keep
 *     muscle in a deficit (Helms 2014; ISSN 2017);
 *   - the high-protein focus 2.0; age 65+ at least 1.2 (PROT-AGE 2013);
 *   - keto at most 1.6; capped at 35% of calories (40% when losing weight,
 *     25% for keto or the lower-carb focus).
 * - Carbs/fat: protein calories first. Endurance and team-sport training set
 *   carbohydrate in g/kg by training load (ACSM/AND/DC 2016: 3-5 light,
 *   5-7 moderate, 6-10 high, 8-12 very high; lower ends used here). Otherwise
 *   the focus sets the fat share (balanced 30%, lower-carb 40%, lower-fat 20%,
 *   keto 70%, Mediterranean 35%). Fat stays within 20-35% (keto/low-carb exempt).
 * - Micros: NIH ODS / IOM DRI tables by age + sex bands with vegan /
 *   vegetarian / flexitarian iron (1.8x veg, 1.4x flex) + zinc (1.5x veg)
 *   bumps and a low-sodium 1500 mg cap.
 */
import { ACTIVITY_LEVELS, isMinor, normalizeProfile } from './profile.js'

/** Calories added to (or taken from) maintenance for the weight goal. */
export function goalAdjustment(goal, tdee) {
  const roundTen = (value) => Math.round(value / 10) * 10
  if (!Number.isFinite(tdee)) return 0
  if (goal === 'lose') return -roundTen(Math.min(tdee * 0.15, 500))
  if (goal === 'gain') return roundTen(Math.min(Math.max(tdee * 0.1, 200), 400))
  return 0
}

// Fat never goes under this share of calories outside keto and lower-carb.
const MIN_FAT_SHARE = 0.2
const PROTEIN_BY_ACTIVITY = { sedentary: 1.0, light: 1.2, moderate: 1.4, very: 1.6, extra: 1.6 }
// Carbohydrate g/kg/day for endurance and team-sport training, by training load.
const CARBS_BY_ACTIVITY = {
  endurance: { sedentary: 3, light: 4, moderate: 5, very: 7, extra: 8 },
  sport: { sedentary: 3, light: 4, moderate: 5, very: 6, extra: 7 },
}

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
  // "Prefer not to say": the average of the two equations.
  if (sex === 'unspecified') return base - 78
  return null
}

export function activityFactor(level) {
  const found = ACTIVITY_LEVELS.find((a) => a.value === level)
  return found ? found.factor : 1.55
}

/** The lowest calorie target for each sex: 1,200 female, 1,500 male, 1,350 prefer not to say. */
export function calorieFloor(sex) {
  return sex === 'female' ? 1200 : sex === 'male' ? 1500 : 1350
}

/**
 * The lowest custom calorie target this person may set: their floor, and under
 * 18 their calculated maintenance, so a minor cannot set a deficit by hand.
 */
export function customCaloriesMinimum(profile) {
  const p = normalizeProfile(profile)
  // No sex chosen yet: that field shows its own error, so use the lowest floor.
  const floor = p.sex === null ? calorieFloor('female') : calorieFloor(p.sex)
  if (!isMinor(p.age)) return floor
  const maintenance = estimateTDEE({ ...p, goal: 'maintain' })
  return maintenance === null ? floor : Math.max(floor, maintenance)
}

/** Calorie target: Mifflin BMR x activity + goal adjustment, floored. */
export function estimateTDEE(profile) {
  const p = normalizeProfile(profile)
  const bmr = estimateBMR(p)
  if (bmr === null) return null
  const tdee = bmr * activityFactor(p.activityLevel)
  const adjusted = tdee + goalAdjustment(p.goal, tdee)
  return Math.round(Math.max(adjusted, calorieFloor(p.sex)))
}

/** Protein in g per kg of body weight per day (see the notes at the top). */
export function proteinPerKg(profile) {
  const p = normalizeProfile(profile)
  const hard = p.activityLevel === 'very' || p.activityLevel === 'extra'
  let rate = PROTEIN_BY_ACTIVITY[p.activityLevel] ?? 1.4
  if (p.training === 'strength' || p.training === 'sport') rate = Math.max(rate, 1.6)
  if (p.training === 'endurance') rate = Math.max(rate, 1.4)
  if (p.goal === 'lose') {
    const floor =
      p.training === 'strength' || p.training === 'sport'
        ? 2.0
        : hard || p.training === 'endurance'
          ? 1.8
          : 1.4
    rate = Math.max(rate, floor)
  }
  if (p.focus === 'highProtein') rate = Math.max(rate, 2.0)
  if (Number(p.age) >= 65) rate = Math.max(rate, 1.2)
  if (p.dietPreference === 'keto') rate = Math.min(rate, 1.6)
  return rate
}

/** Protein g/day from weight and proteinPerKg, capped by share of calories. */
export function proteinTargetG(profile, calorieGoal) {
  const p = normalizeProfile(profile)
  const w = Number(p.weightKg)
  if (!Number.isFinite(w) || w <= 0) return null
  let grams = proteinPerKg(p) * w
  const capShare =
    p.dietPreference === 'keto' || p.focus === 'lowCarb' ? 0.25 : p.goal === 'lose' ? 0.4 : 0.35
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
export function macroTargetsG(profile, calorieGoal, overrides = {}) {
  const protein = Number.isFinite(overrides.protein)
    ? overrides.protein
    : proteinTargetG(profile, calorieGoal)
  if (!Number.isFinite(calorieGoal) || calorieGoal <= 0 || protein === null) {
    return { protein, fat: null, carbs: null }
  }
  const isKeto = profile?.dietPreference === 'keto' || profile?.focus === 'lowCarb'
  const isLowFat = profile?.focus === 'lowFat'
  const isMed = profile?.dietPreference === 'mediterranean'
  const proteinKcal = protein * 4
  let fatShare = 0.3
  if (isKeto) fatShare = profile?.dietPreference === 'keto' ? 0.7 : 0.4
  else if (isLowFat) fatShare = 0.2
  else if (isMed) fatShare = 0.35
  const carbsPerKg = CARBS_BY_ACTIVITY[profile?.training]?.[profile?.activityLevel]
  const weight = Number(profile?.weightKg)
  if (!isKeto && carbsPerKg && weight > 0) {
    // Carbohydrate first for endurance and team sports; fat takes the rest
    // (kept within 20-35% below), never more than the lower-fat focus allows.
    const share = (calorieGoal - proteinKcal - carbsPerKg * weight * 4) / calorieGoal
    fatShare = isLowFat ? Math.min(share, 0.2) : share
  }
  let fatKcal = calorieGoal * fatShare
  if (!isKeto) {
    fatKcal = Math.min(Math.max(fatKcal, calorieGoal * MIN_FAT_SHARE), calorieGoal * 0.35)
  }
  fatKcal = Math.min(fatKcal, Math.max(calorieGoal - proteinKcal, 0))
  if (Number.isFinite(overrides.carbs)) {
    // Custom carbs: fat takes the calories left, never under 20% of them
    // (validateProfile rejects carbs that would need less).
    const left = calorieGoal - proteinKcal - overrides.carbs * 4
    fatKcal = Math.max(left, calorieGoal * MIN_FAT_SHARE)
  }
  const fat = Number.isFinite(overrides.fat) ? overrides.fat : Math.round(fatKcal / 9)
  const carbs = Number.isFinite(overrides.carbs)
    ? overrides.carbs
    : Math.max(Math.round((calorieGoal - proteinKcal - fat * 9) / 4), 0)
  return { protein, fat, carbs }
}

/**
 * The most protein, and the most carbs with that protein, that custom targets
 * may set while fat keeps at least 20% of calories. Null when the profile is
 * incomplete.
 */
export function customMacroLimits(profile) {
  const p = normalizeProfile(profile)
  const calories = p.customCalories ?? estimateTDEE(p)
  if (calories === null) return null
  const protein = p.customProtein ?? proteinTargetG(p, calories)
  const room = calories * (1 - MIN_FAT_SHARE)
  return {
    calories,
    protein: Math.floor(room / 4),
    carbs: Math.max(Math.floor((room - protein * 4) / 4), 0),
  }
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

// "Prefer not to say": the average of the female and male tables.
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
 * Calories and macros in effect: the student's own targets where set, the
 * calculated ones otherwise. Calculated macros fill whatever the student left
 * blank, fitted to their calories and any protein, carbs or fat they chose. Null when
 * the profile is incomplete. `calculated` holds the targets without overrides,
 * `custom` which ones the student set, and `macroCalories` what the macros add
 * up to (it can differ from `calories` when every macro is set by hand).
 */
export function calorieAndMacroTargets(profile) {
  const p = normalizeProfile(profile)
  const auto = estimateTDEE(p)
  if (auto === null) return null
  const calories = p.customCalories ?? auto
  const macros = macroTargetsG(p, calories, {
    protein: p.customProtein,
    fat: p.customFat,
    carbs: p.customCarbs,
  })
  const { carbs } = macros
  return {
    calories,
    protein: macros.protein,
    fat: macros.fat,
    carbs,
    macroCalories: Math.round(macros.protein * 4 + carbs * 4 + macros.fat * 9),
    calculated: { calories: auto, ...macroTargetsG(p, auto) },
    custom: {
      calories: p.customCalories !== null,
      protein: p.customProtein !== null,
      carbs: p.customCarbs !== null,
      fat: p.customFat !== null,
    },
  }
}

/**
 * Full goal map for every nutrient id. Personalized when the profile is
 * complete, otherwise each nutrient falls back to `fallbackGoals`
 * (normally the defaultGoal map built by nutrients.js).
 */
export function personalizedGoals(profile, fallbackGoals = {}) {
  const p = normalizeProfile(profile)
  const targets = calorieAndMacroTargets(p)
  if (targets === null) return { ...fallbackGoals }
  const { calories, ...macros } = targets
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
 * Energy explainer for the Profile preview: BMR, TDEE and the goal adjustment.
 * Returns nulls when the profile is incomplete.
 */
export function energyBreakdown(profile) {
  const p = normalizeProfile(profile)
  const bmr = estimateBMR(p)
  if (bmr === null) {
    return {
      bmr: null,
      tdee: null,
      adjustment: 0,
      calorieGoal: null,
      floored: false,
    }
  }
  const exact = bmr * activityFactor(p.activityLevel)
  const adjustment = goalAdjustment(p.goal, exact)
  const calorieGoal = estimateTDEE(p)
  return {
    bmr: Math.round(bmr),
    tdee: Math.round(exact),
    adjustment,
    calorieGoal,
    // True when the floor raised the target, so BMR x activity + goal no longer adds up.
    floored: calorieGoal > Math.round(exact + adjustment),
  }
}

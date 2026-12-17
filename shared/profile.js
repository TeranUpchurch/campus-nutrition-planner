// requirements.js imports this module too. The cycle is safe because neither
// module calls the other while loading, only inside functions.
import { customCaloriesMinimum, customMacroLimits } from './requirements.js'

/**
 * Profile schema, options, and validation — frontend only.
 *
 * The profile is the ONE object that personalizes every nutrition goal.
 * It is stored in localStorage (see `hooks/useProfile.js`) so no backend is
 * needed yet; when the API exists this exact shape becomes the MongoDB
 * document / request body with no component changes.
 *
 * Canonical units are metric (cm / kg). The form accepts imperial input and
 * converts immediately, so the rest of the app only ever sees metric.
 */

/**
 * Sex matters for DRI tables (iron, zinc, vitamin A/C/K, magnesium, ...).
 * "Prefer not to say" uses the average of the two.
 */
export const SEX_OPTIONS = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'unspecified', label: 'Prefer not to say' },
]
const SEX_VALUES = new Set(SEX_OPTIONS.map((option) => option.value))

/** Under this age no weight-loss target is offered. */
export const ADULT_AGE = 18

/** True for a known age under 18. */
export function isMinor(age) {
  const value = Number(age)
  return age !== '' && age !== null && Number.isFinite(value) && value > 0 && value < ADULT_AGE
}

/** The goal options this age may choose: no weight loss under 18. */
export function goalOptionsFor(age) {
  return isMinor(age) ? GOAL_OPTIONS.filter((option) => option.value !== 'lose') : GOAL_OPTIONS
}

/** Mifflin-St Jeor activity multipliers (most validated for BMR-based TDEE). */
export const ACTIVITY_LEVELS = [
  {
    value: 'sedentary',
    label: 'Sedentary',
    description: 'Little or no exercise, mostly sitting (desk + classes).',
    factor: 1.2,
  },
  {
    value: 'light',
    label: 'Lightly active',
    description: 'Light exercise 1-3 days/week or lots of campus walking.',
    factor: 1.375,
  },
  {
    value: 'moderate',
    label: 'Moderately active',
    description: 'Moderate exercise 3-5 days/week.',
    factor: 1.55,
  },
  {
    value: 'very',
    label: 'Very active',
    description: 'Hard exercise 6-7 days/week or physical job + training.',
    factor: 1.725,
  },
  {
    value: 'extra',
    label: 'Extra active',
    description: 'Very hard training twice a day or labor-intensive days.',
    factor: 1.9,
  },
]

/**
 * What the student trains for, if anything. Sets protein (and, for endurance and
 * team sports, carbohydrate) per kg of body weight; see requirements.js.
 */
export const TRAINING_OPTIONS = [
  {
    value: 'general',
    label: 'No specific training',
    description: 'Targets for everyday health.',
  },
  {
    value: 'strength',
    label: 'Build muscle and strength',
    description: 'Lifting or resistance training most weeks.',
  },
  {
    value: 'endurance',
    label: 'Endurance',
    description: 'Running, cycling, swimming or rowing most weeks.',
  },
  {
    value: 'sport',
    label: 'Team or court sport',
    description: 'Practices and games, such as soccer, basketball or tennis.',
  },
]

/** Weight goal adjusts the TDEE up or down (see requirements.js). */
export const GOAL_OPTIONS = [
  { value: 'maintain', label: 'Maintain weight', description: 'Eat at maintenance.' },
  {
    value: 'lose',
    label: 'Lose weight',
    description: 'Gentle deficit (about 15% below maintenance, at most 500 kcal/day).',
  },
  {
    value: 'gain',
    label: 'Gain weight',
    description: 'Lean surplus (about 10% above maintenance).',
  },
]

/** Eating pattern. Affects protein/iron/zinc guidance, never blocks saving. */
export const DIET_PREFERENCES = [
  { value: 'omnivore', label: 'Omnivore', description: 'No pattern restrictions.' },
  { value: 'flexitarian', label: 'Flexitarian', description: 'Mostly plants, meat sometimes.' },
  { value: 'vegetarian', label: 'Vegetarian', description: 'No meat or fish.' },
  { value: 'vegan', label: 'Vegan', description: 'No animal products.' },
  { value: 'pescatarian', label: 'Pescatarian', description: 'Fish but no other meat.' },
  {
    value: 'mediterranean',
    label: 'Mediterranean',
    description: 'Plants, olive oil, fish, whole grains.',
  },
  { value: 'halal', label: 'Halal', description: 'Permissible foods under Islamic law.' },
  { value: 'kosher', label: 'Kosher', description: 'Prepared per Jewish dietary law.' },
  { value: 'keto', label: 'Ketogenic / low-carb', description: 'Very low carbs, higher fat.' },
  { value: 'paleo', label: 'Paleo', description: 'Whole foods, no grains or legumes.' },
]

/** Allergies / intolerances / religious rules for dining-hall filtering. */
export const RESTRICTION_OPTIONS = [
  { value: 'dairy', label: 'Dairy-free / lactose-free' },
  { value: 'gluten', label: 'Gluten-free' },
  { value: 'nuts', label: 'Tree nut / peanut allergy' },
  { value: 'soy', label: 'Soy-free' },
  { value: 'eggs', label: 'Egg-free' },
  { value: 'shellfish', label: 'Shellfish-free' },
  { value: 'fish', label: 'Fish-free' },
  { value: 'sesame', label: 'Sesame-free' },
  { value: 'pork', label: 'No pork' },
  { value: 'alcohol', label: 'No alcohol' },
  { value: 'caffeine', label: 'No caffeine' },
  { value: 'spicy', label: 'No spicy foods' },
]

/**
 * Health focus — the "dietary need" knob that tweaks macro/micronutrient
 * targets beyond the DRI defaults.
 */
export const FOCUS_OPTIONS = [
  { value: 'balanced', label: 'Balanced', description: 'Standard AMDR split.' },
  {
    value: 'highProtein',
    label: 'High-protein',
    description: 'Protein at 2.0 g per kg, the top of the range studied for muscle.',
  },
  {
    value: 'lowCarb',
    label: 'Lower-carb',
    description: 'Fewer carbs; about 40% of calories from fat.',
  },
  {
    value: 'lowFat',
    label: 'Lower-fat',
    description: 'Less fat, more carbs within AMDR ranges.',
  },
  {
    value: 'lowSodium',
    label: 'Low-sodium',
    description: 'Caps sodium at 1,500 mg (AHA guidance).',
  },
  {
    value: 'highFiber',
    label: 'High-fiber',
    description: 'Aims for 14 g fiber per 1,000 kcal (IOM guidance).',
  },
  {
    value: 'boneHealth',
    label: 'Bone health',
    description: 'Prioritizes calcium, vitamin D, and magnesium.',
  },
]

/**
 * Targets a student sets themselves, for example from a coach, doctor or
 * dietitian. Blank means "use the calculated target". Calories never go under
 * the calculator's floor for the person's sex (1,200 kcal female, 1,500 male,
 * 1,350 prefer not to say; `min` below is the lowest of these), and under 18
 * never under their calculated maintenance (see customCaloriesMinimum).
 */
export const CUSTOM_TARGETS = [
  {
    key: 'customCalories',
    nutrient: 'calories',
    label: 'Calories',
    unit: 'kcal',
    min: 1200,
    max: 6000,
  },
  { key: 'customProtein', nutrient: 'protein', label: 'Protein', unit: 'g', min: 20, max: 400 },
  { key: 'customCarbs', nutrient: 'carbs', label: 'Carbs', unit: 'g', min: 20, max: 1000 },
  { key: 'customFat', nutrient: 'fat', label: 'Fat', unit: 'g', min: 20, max: 400 },
]

/** Height input modes offered by the form. */
export const HEIGHT_UNITS = ['cm', 'ftin']

/** Weight input modes offered by the form. */
export const WEIGHT_UNITS = ['kg', 'lb']

/**
 * Empty profile — every field blank except safe defaults for dropdowns.
 * `restrictions` is always an array so checkbox toggling never null-checks.
 */
export const PROFILE_EMPTY = {
  age: '',
  sex: '',
  heightCm: '',
  weightKg: '',
  activityLevel: 'moderate',
  training: 'general',
  goal: 'maintain',
  dietPreference: 'omnivore',
  restrictions: [],
  focus: 'balanced',
  customCalories: '',
  customProtein: '',
  customCarbs: '',
  customFat: '',
}

/** LocalStorage key (bump the suffix to invalidate old saved shapes). */
export const PROFILE_STORAGE_KEY = 'cnp.profile.v1'

/** Unit conversions (canonical storage is metric). */
export function lbToKg(lb) {
  return lb / 2.20462
}

export function kgToLb(kg) {
  return kg * 2.20462
}

export function feetInchesToCm(feet, inches) {
  return (Number(feet) * 12 + Number(inches)) * 2.54
}

/** Split a cm value into feet + remaining inches for the imperial inputs. */
export function cmToFtIn(cm) {
  // Round before splitting: rounding the remainder alone turns 71.97 in into
  // 5 ft 12 in instead of 6 ft 0 in.
  const totalIn = Math.round((Number(cm) / 2.54) * 10) / 10
  const feet = Math.floor(totalIn / 12)
  const inches = Math.round((totalIn - feet * 12) * 10) / 10
  return { feet, inches }
}

function isPositiveNumber(value) {
  const n = Number(value)
  return value !== '' && value !== null && Number.isFinite(n) && n > 0
}

/**
 * Coerces raw form state into the canonical profile shape the goal
 * calculator consumes: numbers become numbers, blanks become null.
 */
export function normalizeProfile(raw = {}) {
  const toNumberOrNull = (v) => {
    if (v === '' || v === null || v === undefined) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }
  return {
    age: toNumberOrNull(raw.age),
    sex: SEX_VALUES.has(raw.sex) ? raw.sex : null,
    heightCm: toNumberOrNull(raw.heightCm),
    weightKg: toNumberOrNull(raw.weightKg),
    activityLevel: raw.activityLevel ?? 'moderate',
    training: raw.training ?? 'general',
    // No weight-loss target under 18, even from an older saved profile (H8).
    goal: raw.goal === 'lose' && isMinor(raw.age) ? 'maintain' : (raw.goal ?? 'maintain'),
    dietPreference: raw.dietPreference ?? 'omnivore',
    restrictions: Array.isArray(raw.restrictions) ? raw.restrictions : [],
    focus: raw.focus ?? 'balanced',
    ...Object.fromEntries(CUSTOM_TARGETS.map(({ key }) => [key, toNumberOrNull(raw[key])])),
  }
}

/**
 * Validates raw form state. Returns `{ field: message }` (empty = valid).
 * Only age/sex/height/weight block energy math; diet fields never block.
 */
export function validateProfile(raw = {}) {
  const errors = {}
  if (!isPositiveNumber(raw.age)) {
    errors.age = 'Enter your age in years.'
  } else if (Number(raw.age) < 14 || Number(raw.age) > 100) {
    errors.age = 'Age should be between 14 and 100.'
  }
  if (!SEX_VALUES.has(raw.sex)) {
    errors.sex =
      'Select an option so iron and vitamin targets can adjust, or choose Prefer not to say.'
  }
  if (!isPositiveNumber(raw.heightCm)) {
    errors.heightCm = 'Enter your height.'
  } else if (Number(raw.heightCm) < 120 || Number(raw.heightCm) > 230) {
    errors.heightCm = 'Height looks off — expected 120-230 cm.'
  }
  if (!isPositiveNumber(raw.weightKg)) {
    errors.weightKg = 'Enter your weight.'
  } else if (Number(raw.weightKg) < 30 || Number(raw.weightKg) > 300) {
    errors.weightKg = 'Weight looks off — expected 30-300 kg.'
  }
  for (const { key, unit, max, ...target } of CUSTOM_TARGETS) {
    const value = raw[key]
    if (value === '' || value === null || value === undefined) continue
    const n = Number(value)
    const min = key === 'customCalories' ? customCaloriesMinimum(raw) : target.min
    if (!Number.isFinite(n) || n < min || n > max) {
      const kcal = min.toLocaleString('en-US')
      const range = `${kcal} to ${max.toLocaleString('en-US')} ${unit}`
      if (key !== 'customCalories')
        errors[key] = `Enter ${range}, or leave it blank to use the calculated target.`
      else if (min > max) errors[key] = 'Under 18, leave this blank to use your calculated target.'
      else if (isMinor(raw.age))
        errors[key] =
          `Enter ${range}, or leave it blank to use the calculated target. Under 18, your own target cannot be lower than your calculated maintenance (${kcal} kcal).`
      else
        errors[key] =
          `Enter ${range}, or leave it blank to use the calculated target. For less than ${kcal} kcal, plan with a doctor or registered dietitian.`
    }
  }
  // Fat keeps at least 20% of calories unless the student set fat too.
  const blank = (key) => raw[key] === '' || raw[key] === null || raw[key] === undefined
  const limits = Object.keys(errors).length === 0 && blank('customFat') && customMacroLimits(raw)
  if (limits) {
    const kcal = limits.calories.toLocaleString('en-US')
    if (!blank('customProtein') && Number(raw.customProtein) > limits.protein)
      errors.customProtein = `With ${kcal} kcal a day, enter at most ${limits.protein} g, so at least 20% of calories can come from fat.`
    else if (!blank('customCarbs') && Number(raw.customCarbs) > limits.carbs)
      errors.customCarbs = `With ${kcal} kcal a day and your protein, enter at most ${limits.carbs} g, so at least 20% of calories can come from fat.`
  }
  return errors
}

/** True when the profile has enough data for BMR/TDEE math. */
export function isProfileComplete(raw = {}) {
  return Object.keys(validateProfile(raw)).length === 0
}

/**
 * The stored profile as form state, keeping only known fields with sensible
 * values. A corrupted or hand-edited entry falls back to blanks
 * and defaults instead of breaking pages; the stored value is untouched until
 * the student saves again.
 */
export function readStoredProfile(raw) {
  let parsed
  try {
    parsed = raw ? JSON.parse(raw) : null
  } catch {
    parsed = null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ...PROFILE_EMPTY }
  const pick = (field, options) =>
    options.some((option) => option.value === parsed[field]) ? parsed[field] : PROFILE_EMPTY[field]
  const number = (field) => {
    const value = parsed[field]
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value
    if (typeof value === 'string' && value.trim() !== '' && Number(value) > 0) return value
    return ''
  }
  const known = new Set(RESTRICTION_OPTIONS.map((option) => option.value))
  const profile = {
    age: number('age'),
    sex: pick('sex', SEX_OPTIONS),
    heightCm: number('heightCm'),
    weightKg: number('weightKg'),
    activityLevel: pick('activityLevel', ACTIVITY_LEVELS),
    training: pick('training', TRAINING_OPTIONS),
    goal: pick('goal', GOAL_OPTIONS),
    dietPreference: pick('dietPreference', DIET_PREFERENCES),
    restrictions: Array.isArray(parsed.restrictions)
      ? [...new Set(parsed.restrictions.filter((value) => known.has(value)))]
      : [],
    focus: pick('focus', FOCUS_OPTIONS),
    ...Object.fromEntries(CUSTOM_TARGETS.map(({ key }) => [key, number(key)])),
  }
  // A custom target saved under older, looser rules (or before a birthday or a
  // new weight) is ignored, so the calculated one is used and pages keep working.
  // One at a time, calories first, since the others are checked against it.
  for (let pass = 0; pass < CUSTOM_TARGETS.length; pass += 1) {
    const errors = validateProfile(profile)
    const invalid = CUSTOM_TARGETS.find(({ key }) => errors[key])
    if (!invalid) break
    profile[invalid.key] = ''
  }
  return profile
}

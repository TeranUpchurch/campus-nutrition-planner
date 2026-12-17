import assert from 'node:assert/strict'
import test from 'node:test'
import { isProfileComplete, readStoredProfile, validateProfile } from './profile.js'
import { calorieAndMacroTargets, personalizedGoals } from './requirements.js'

const student = {
  age: 20,
  sex: 'female',
  heightCm: 165,
  weightKg: 60,
  activityLevel: 'moderate',
  goal: 'maintain',
  dietPreference: 'omnivore',
  restrictions: [],
  focus: 'balanced',
}

test('blank custom targets keep every calculated target', () => {
  const targets = calorieAndMacroTargets({ ...student, customCalories: '', customFat: null })
  assert.deepEqual(
    {
      calories: targets.calories,
      protein: targets.protein,
      fat: targets.fat,
      carbs: targets.carbs,
    },
    {
      calories: targets.calculated.calories,
      protein: targets.calculated.protein,
      fat: targets.calculated.fat,
      carbs: targets.calculated.carbs,
    },
  )
  assert.deepEqual(targets.custom, { calories: false, protein: false, carbs: false, fat: false })
})

test('custom calories refit the calculated macros; custom macros replace theirs', () => {
  const own = calorieAndMacroTargets({ ...student, customCalories: '2500' })
  assert.equal(own.calories, 2500)
  assert.equal(own.custom.calories, true)
  assert.ok(Math.abs(own.macroCalories - 2500) < 10)
  assert.ok(own.carbs > own.calculated.carbs)

  const protein = calorieAndMacroTargets({ ...student, customProtein: '130' })
  assert.equal(protein.protein, 130)
  assert.equal(protein.calories, protein.calculated.calories)
  // Carbs make room for the extra protein, so the day still adds up.
  assert.ok(Math.abs(protein.macroCalories - protein.calories) < 10)

  const all = calorieAndMacroTargets({
    ...student,
    customCalories: 2000,
    customProtein: 150,
    customCarbs: 300,
    customFat: 80,
  })
  assert.deepEqual([all.calories, all.protein, all.carbs, all.fat], [2000, 150, 300, 80])
  assert.equal(all.macroCalories, 2520)

  const goals = personalizedGoals({ ...student, customCalories: 2200, customCarbs: 250 }, {})
  assert.equal(goals.calories, 2200)
  assert.equal(goals.carbs, 250)
})

test('custom targets must be in range; blank is fine', () => {
  assert.deepEqual(validateProfile({ ...student, customCalories: '', customProtein: '' }), {})
  const errors = validateProfile({
    ...student,
    customCalories: '900',
    customProtein: '500',
    customCarbs: 'lots',
    customFat: '60',
  })
  assert.deepEqual(Object.keys(errors).sort(), ['customCalories', 'customCarbs', 'customProtein'])
  assert.match(errors.customCalories, /1,200 to 6,000 kcal.*doctor or registered dietitian/)
})

test('custom calories cannot go under the floor for that sex', () => {
  const error = (changes) => validateProfile({ ...student, ...changes }).customCalories
  assert.equal(error({ sex: 'female', customCalories: 1200 }), undefined)
  assert.match(error({ sex: 'male', customCalories: 1499 }), /1,500 to 6,000 kcal/)
  assert.equal(error({ sex: 'male', customCalories: 1500 }), undefined)
  assert.match(error({ sex: 'unspecified', customCalories: 1300 }), /1,350 to 6,000 kcal/)
  assert.equal(error({ sex: 'unspecified', customCalories: '1350' }), undefined)
})

test('under 18, custom calories cannot go under calculated maintenance', () => {
  // 10 x 50 + 6.25 x 160 - 5 x 16 - 161 = 1,259; x 1.55 = 1,951 kcal.
  const teen = { ...student, age: 16, heightCm: 160, weightKg: 50, goal: 'gain' }
  const error = validateProfile({ ...teen, customCalories: 1950 }).customCalories
  assert.match(error, /1,951 to 6,000 kcal/)
  assert.match(error, /Under 18/)
  assert.equal(validateProfile({ ...teen, customCalories: 1951 }).customCalories, undefined)
  assert.equal(validateProfile({ ...teen, customCalories: 2600 }).customCalories, undefined)
  // Maintenance above the 6,000 kcal maximum leaves only the calculated target.
  const big = {
    ...teen,
    sex: 'male',
    age: 14,
    heightCm: 230,
    weightKg: 300,
    activityLevel: 'extra',
  }
  assert.match(validateProfile({ ...big, customCalories: 6000 }).customCalories, /leave this blank/)
  // At 18 the adult floor applies.
  assert.equal(
    validateProfile({ ...teen, age: 18, customCalories: 1300 }).customCalories,
    undefined,
  )
})

test('a saved custom calorie target now under the minimum is ignored when read', () => {
  const read = (profile) => readStoredProfile(JSON.stringify(profile))
  const man = read({ ...student, sex: 'male', customCalories: 1300, customProtein: 120 })
  assert.equal(man.customCalories, '')
  assert.equal(man.customProtein, 120)
  assert.equal(isProfileComplete(man), true)
  const teen = read({ ...student, age: 16, heightCm: 160, weightKg: 50, customCalories: 1500 })
  assert.equal(teen.customCalories, '')
  assert.equal(isProfileComplete(teen), true)
  assert.equal(read({ ...student, customCalories: 1250 }).customCalories, 1250)
  // An unfinished profile keeps what it can: no sex chosen yet, so the lowest floor.
  assert.equal(read({ customCalories: 1250 }).customCalories, 1250)
})

test('custom carbs refit fat to the calories left, as the profile page says', () => {
  // 2,124 kcal; protein 1.4 g/kg x 60 kg = 84 g (336 kcal); 200 g carbs (800 kcal)
  // leave 988 kcal = 110 g fat.
  const t = calorieAndMacroTargets({ ...student, customCarbs: 200 })
  assert.deepEqual([t.calories, t.protein, t.carbs, t.fat], [2124, 84, 200, 110])
  assert.ok(Math.abs(t.macroCalories - t.calories) < 10)
  // A custom fat still wins over the refit.
  assert.equal(calorieAndMacroTargets({ ...student, customCarbs: 200, customFat: 60 }).fat, 60)
})

test('custom protein and carbs must leave fat at least 20% of calories', () => {
  // 80% of 1,500 kcal is 1,200 kcal: at most 300 g protein.
  const own = { ...student, customCalories: 1500 }
  assert.match(validateProfile({ ...own, customProtein: 301 }).customProtein, /at most 300 g.*20%/)
  assert.deepEqual(validateProfile({ ...own, customProtein: 300 }), {})
  // 80% of 2,124 kcal is 1,699 kcal; less 336 kcal of protein leaves 340 g carbs.
  assert.match(validateProfile({ ...student, customCarbs: 341 }).customCarbs, /at most 340 g.*20%/)
  assert.deepEqual(validateProfile({ ...student, customCarbs: 340 }), {})
  assert.ok(calorieAndMacroTargets({ ...student, customCarbs: 340 }).fat * 9 >= 2124 * 0.2 - 9)
  // Every macro set by hand is the student's own split.
  assert.deepEqual(
    validateProfile({ ...own, customProtein: 301, customCarbs: 100, customFat: 20 }),
    {},
  )
  // A saved combination that breaks this is ignored when read.
  const read = readStoredProfile(JSON.stringify({ ...student, customCarbs: 400 }))
  assert.equal(read.customCarbs, '')
})

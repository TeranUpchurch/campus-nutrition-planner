import assert from 'node:assert/strict'
import test from 'node:test'
import { validateProfile } from './profile.js'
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

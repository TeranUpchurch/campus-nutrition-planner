import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVITY_LEVELS,
  DIET_PREFERENCES,
  FOCUS_OPTIONS,
  GOAL_OPTIONS,
  SEX_OPTIONS,
  TRAINING_OPTIONS,
} from './profile.js'
import {
  calorieAndMacroTargets,
  energyBreakdown,
  goalAdjustment,
  macroTargetsG,
  proteinPerKg,
  proteinTargetG,
} from './requirements.js'

const student = {
  age: 20,
  sex: 'male',
  heightCm: 178,
  weightKg: 75,
  activityLevel: 'moderate',
  training: 'general',
  goal: 'maintain',
  dietPreference: 'omnivore',
  restrictions: [],
  focus: 'balanced',
}

test('protein per kg follows activity, training and goal, not the 0.8 g/kg minimum', () => {
  const rate = (changes) => proteinPerKg({ ...student, ...changes })
  assert.equal(rate({ activityLevel: 'sedentary' }), 1.0)
  assert.equal(rate({}), 1.4)
  assert.equal(rate({ activityLevel: 'very' }), 1.6)
  assert.equal(rate({ training: 'strength' }), 1.6)
  assert.equal(rate({ training: 'sport' }), 1.6)
  assert.equal(rate({ training: 'endurance', activityLevel: 'light' }), 1.4)
  // A deficit keeps more muscle with more protein, most of all when training.
  assert.equal(rate({ goal: 'lose', activityLevel: 'sedentary' }), 1.4)
  assert.equal(rate({ goal: 'lose', training: 'endurance' }), 1.8)
  assert.equal(rate({ goal: 'lose', training: 'strength' }), 2.0)
  assert.equal(rate({ focus: 'highProtein' }), 2.0)
  assert.equal(rate({ age: 70, activityLevel: 'sedentary' }), 1.2)
  assert.equal(rate({ dietPreference: 'keto', focus: 'highProtein' }), 1.6)
  assert.equal(proteinTargetG({ ...student, training: 'strength' }, 2800), 120)
  // Never more than 35% of calories (40% while losing weight).
  assert.equal(proteinTargetG({ ...student, focus: 'highProtein' }, 1200), 105)
  assert.equal(proteinTargetG({ ...student, goal: 'lose', focus: 'highProtein' }, 1200), 120)
})

test('the weight goal scales with maintenance calories', () => {
  assert.equal(goalAdjustment('maintain', 2600), 0)
  assert.equal(goalAdjustment('lose', 2000), -300)
  assert.equal(goalAdjustment('lose', 4000), -500)
  assert.equal(goalAdjustment('gain', 1800), 200)
  assert.equal(goalAdjustment('gain', 2600), 260)
  assert.equal(goalAdjustment('gain', 5000), 400)
  const { tdee, adjustment, calorieGoal } = energyBreakdown({ ...student, goal: 'lose' })
  assert.equal(adjustment, -Math.round((tdee * 0.15) / 10) * 10)
  assert.ok(Math.abs(calorieGoal - (tdee + adjustment)) <= 1)
})

test('endurance and team sports set carbohydrate per kg by training load', () => {
  const runner = { ...student, training: 'endurance', activityLevel: 'very' }
  const { protein, fat, carbs } = macroTargetsG(runner, 3400)
  assert.equal(carbs, 7 * 75)
  assert.equal(protein, 120)
  assert.ok(Math.abs(protein * 4 + carbs * 4 + fat * 9 - 3400) < 10)
  // Fat never drops under 20% of calories to make room for carbohydrate.
  const tight = macroTargetsG({ ...runner, activityLevel: 'extra' }, 2600)
  assert.ok(tight.fat * 9 >= 2600 * 0.2 - 9)
  assert.ok(tight.carbs < 8 * 75)
  // Keto keeps its own split.
  assert.ok(macroTargetsG({ ...runner, dietPreference: 'keto' }, 3400).carbs < 150)
})

test('protein, carbs and fat add up to the calorie target, with or without a profile', async () => {
  const { NUTRIENTS } = await import('./nutrients.js')
  const kcal = (p, c, f) => p * 4 + c * 4 + f * 9
  const d = Object.fromEntries(
    ['calories', 'protein', 'carbs', 'fat'].map((id) => [id, NUTRIENTS[id].defaultGoal]),
  )
  assert.ok(Math.abs(kcal(d.protein, d.carbs, d.fat) - d.calories) <= 5)

  // Every combination of the profile's choices, at three body sizes and four ages.
  const values = (options) => options.map((option) => option.value)
  const choices = {
    sex: values(SEX_OPTIONS),
    activityLevel: values(ACTIVITY_LEVELS),
    goal: values(GOAL_OPTIONS),
    dietPreference: values(DIET_PREFERENCES),
    focus: values(FOCUS_OPTIONS),
    training: values(TRAINING_OPTIONS),
  }
  let profiles = [{}]
  for (const [field, options] of Object.entries(choices)) {
    profiles = profiles.flatMap((profile) =>
      options.map((value) => ({ ...profile, [field]: value })),
    )
  }
  let checked = 0
  for (const base of profiles) {
    for (const [age, heightCm, weightKg] of [
      ['16', '160', '50'],
      ['20', '175', '70'],
      ['40', '190', '120'],
      ['70', '165', '60'],
    ]) {
      const t = calorieAndMacroTargets({ ...base, age, heightCm, weightKg })
      const off = Math.abs(kcal(t.protein, t.carbs, t.fat) - t.calories) / t.calories
      assert.ok(off <= 0.01, `${JSON.stringify(base)} ${age}: ${JSON.stringify(t)}`)
      checked++
    }
  }
  assert.ok(checked > 1000)
})

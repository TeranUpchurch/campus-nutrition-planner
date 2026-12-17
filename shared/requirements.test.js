import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ageBand,
  calorieAndMacroTargets,
  energyBreakdown,
  estimateBMR,
  estimateTDEE,
  microTargets,
} from './requirements.js'

// Expected values are worked out by hand from the formulas in the notes at the
// top of requirements.js and on the Help page (Mifflin-St Jeor, the activity
// factors, the goal rules and floors, the US DRI tables), not copied from the
// code's output.

const man = {
  age: 20,
  sex: 'male',
  heightCm: 175,
  weightKg: 70,
  activityLevel: 'moderate',
  training: 'general',
  goal: 'maintain',
  dietPreference: 'omnivore',
  restrictions: [],
  focus: 'balanced',
}
// 10 x 60 + 6.25 x 165 - 5 x 20 - 161 = 1,370.25 kcal at rest.
const woman = { ...man, sex: 'female', heightCm: 165, weightKg: 60 }
// A small, older, sedentary body, so every sex lands under its floor.
const small = { ...man, age: 60, heightCm: 150, weightKg: 40, activityLevel: 'sedentary' }

test('Mifflin-St Jeor resting energy for each sex', () => {
  // 10 x 70 + 6.25 x 175 - 5 x 20 + 5
  assert.equal(estimateBMR(man), 1698.75)
  assert.equal(estimateBMR(woman), 1370.25)
  // Prefer not to say: halfway between +5 and -161, so -78.
  // 10 x 65 + 6.25 x 170 - 5 x 20 - 78
  assert.equal(estimateBMR({ ...man, sex: 'unspecified', heightCm: 170, weightKg: 65 }), 1534.5)
  assert.equal(estimateBMR({ ...man, sex: '' }), null)
  assert.equal(estimateBMR({ ...man, weightKg: '' }), null)
})

test('a 20-year-old man, 175 cm, 70 kg, moderately active needs 2,633 kcal', () => {
  // 1,698.75 x 1.55 = 2,633.06
  assert.equal(estimateTDEE(man), 2633)
  // 1,534.5 x 1.55 = 2,378.48
  assert.equal(estimateTDEE({ ...man, sex: 'unspecified', heightCm: 170, weightKg: 65 }), 2378)
})

test('every activity level multiplies resting energy by its factor', () => {
  const expected = {
    sedentary: 1644, // 1,370.25 x 1.2 = 1,644.3
    light: 1884, // x 1.375 = 1,884.09
    moderate: 2124, // x 1.55 = 2,123.89
    very: 2364, // x 1.725 = 2,363.68
    extra: 2603, // x 1.9 = 2,603.48
  }
  for (const [activityLevel, kcal] of Object.entries(expected))
    assert.equal(estimateTDEE({ ...woman, activityLevel }), kcal, activityLevel)
})

test('targets never go under 1,200 (female), 1,500 (male) or 1,350 kcal (prefer not to say)', () => {
  // Resting energy 1,042.5 / 876.5 / 959.5, times 1.2 = 1,251 / 1,051.8 / 1,151.4.
  assert.equal(estimateTDEE(small), 1500)
  assert.equal(estimateTDEE({ ...small, sex: 'female' }), 1200)
  assert.equal(estimateTDEE({ ...small, sex: 'unspecified' }), 1350)
  // A weight-loss goal cannot push under the floor either: 1,051.8 - 160 = 891.8.
  assert.equal(estimateTDEE({ ...small, sex: 'female', goal: 'lose' }), 1200)
})

test('lose takes 15% (at most 500 kcal); gain adds 10% (200 to 400 kcal)', () => {
  // 15% of 2,633.06 = 395, rounded to 390.
  assert.equal(estimateTDEE({ ...man, goal: 'lose' }), 2243)
  // 10% of 2,633.06 = 263, rounded to 260.
  assert.equal(estimateTDEE({ ...man, goal: 'gain' }), 2893)
  // 10 x 110 + 6.25 x 190 - 5 x 25 + 5 = 2,167.5; x 1.9 = 4,118.25.
  const big = { ...man, age: 25, heightCm: 190, weightKg: 110, activityLevel: 'extra' }
  assert.equal(estimateTDEE({ ...big, goal: 'lose' }), 3618) // 500 kcal cap
  assert.equal(estimateTDEE({ ...big, goal: 'gain' }), 4518) // 400 kcal cap
  // 10% of 1,644.3 is 164, under the 200 kcal minimum.
  assert.equal(estimateTDEE({ ...woman, activityLevel: 'sedentary', goal: 'gain' }), 1844)
})

test('under 18 a weight-loss goal is treated as maintain; gain is still allowed', () => {
  // 10 x 50 + 6.25 x 160 - 5 x 16 - 161 = 1,259; x 1.55 = 1,951.45.
  const teen = { ...woman, age: 16, heightCm: 160, weightKg: 50 }
  assert.equal(estimateTDEE({ ...teen, goal: 'lose' }), 1951)
  assert.equal(estimateTDEE({ ...teen, goal: 'maintain' }), 1951)
  assert.equal(estimateTDEE({ ...teen, goal: 'gain' }), 2151) // +200
  // From 18 the choice is kept: 10 x 50 + 6.25 x 160 - 90 - 161 = 1,249; x 1.55 = 1,935.95,
  // less 15% (290) = 1,645.95.
  assert.equal(estimateTDEE({ ...teen, age: 18, goal: 'lose' }), 1646)
})

test('balanced macros: protein per kg first, 30% fat, carbs make up the rest', () => {
  // 1.4 g/kg x 70 kg = 98 g (392 kcal); 30% of 2,633 = 790 kcal = 88 g fat;
  // (2,633 - 392 - 792) / 4 = 362 g carbs.
  const t = calorieAndMacroTargets(man)
  assert.deepEqual([t.calories, t.protein, t.fat, t.carbs], [2633, 98, 88, 362])
})

test('DRI age bands switch at 19, 31 and 51', () => {
  assert.equal(ageBand(14), '14-18')
  assert.equal(ageBand(18), '14-18')
  assert.equal(ageBand(19), '19-30')
  assert.equal(ageBand(30), '19-30')
  assert.equal(ageBand(31), '31-50')
  assert.equal(ageBand(50), '31-50')
  assert.equal(ageBand(51), '51+')
  const at = (sex, age) => microTargets({ ...man, sex, age })
  // Iron (mg), female: 15 at 14-18, 18 at 19-50, 8 from 51.
  assert.deepEqual(
    [18, 19, 50, 51].map((age) => at('female', age).iron),
    [15, 18, 18, 8],
  )
  // Calcium (mg), female: 1,300 at 14-18, 1,000 at 19-50, 1,200 from 51.
  assert.deepEqual(
    [18, 19, 50, 51].map((age) => at('female', age).calcium),
    [1300, 1000, 1000, 1200],
  )
  // Vitamin C (mg), male: 75 at 14-18, 90 from 19.
  assert.deepEqual(
    [14, 18, 19].map((age) => at('male', age).vitaminC),
    [75, 75, 90],
  )
  // Magnesium (mg), male: 410 at 14-18, 400 at 19-30, 420 from 31.
  assert.deepEqual(
    [18, 19, 30, 31].map((age) => at('male', age).magnesium),
    [410, 400, 400, 420],
  )
  // Zinc (mg): female 9 at 14-18 then 8; male 11 throughout.
  assert.deepEqual(
    [18, 19].map((age) => at('female', age).zinc),
    [9, 8],
  )
  assert.deepEqual(
    [18, 19].map((age) => at('male', age).zinc),
    [11, 11],
  ) // Potassium (mg, 2019 AI): female 2,300 at 14-18, 2,600 from 19.
  assert.deepEqual(
    [18, 19].map((age) => at('female', age).potassium),
    [2300, 2600],
  )
  // Chromium (mcg AI): male 35 at 14-50.
  assert.deepEqual(
    [18, 19].map((age) => at('male', age).chromium),
    [35, 35],
  )
})

test('vegetarian and vegan iron x1.8 and zinc x1.5; flexitarian iron x1.4', () => {
  for (const dietPreference of ['vegan', 'vegetarian']) {
    const female = microTargets({ ...woman, dietPreference })
    assert.equal(female.iron, 32.4, dietPreference) // 18 x 1.8
    assert.equal(female.zinc, 12, dietPreference) // 8 x 1.5
    const male = microTargets({ ...man, dietPreference })
    assert.equal(male.iron, 14.4, dietPreference) // 8 x 1.8
    assert.equal(male.zinc, 16.5, dietPreference) // 11 x 1.5
  }
  const flexitarian = microTargets({ ...woman, dietPreference: 'flexitarian' })
  assert.equal(flexitarian.iron, 25.2) // 18 x 1.4
  assert.equal(flexitarian.zinc, 8)
  for (const dietPreference of ['omnivore', 'pescatarian', 'mediterranean', 'keto']) {
    const micros = microTargets({ ...woman, dietPreference })
    assert.deepEqual([micros.iron, micros.zinc], [18, 8], dietPreference)
  }
})

test('the low-sodium focus caps sodium at 1,500 mg; otherwise 2,300 mg', () => {
  assert.equal(microTargets(man).sodium, 2300)
  assert.equal(microTargets({ ...man, focus: 'lowSodium' }).sodium, 1500)
  assert.equal(microTargets({ ...woman, age: 16, focus: 'lowSodium' }).sodium, 1500)
})

test('the energy breakdown says when the target was raised to the floor', () => {
  // 1,051.8 - 160 = 891.8, raised to 1,200.
  const raised = energyBreakdown({ ...small, sex: 'female', goal: 'lose' })
  assert.deepEqual([raised.tdee, raised.adjustment, raised.calorieGoal], [1052, -160, 1200])
  assert.equal(raised.floored, true)
  assert.equal(energyBreakdown(man).floored, false)
  assert.equal(energyBreakdown({ ...man, goal: 'lose' }).floored, false)
  assert.equal(energyBreakdown({ ...man, sex: '' }).floored, false)
})

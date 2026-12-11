import assert from 'node:assert/strict'
import test from 'node:test'
import {
  goalOptionsFor,
  isMinor,
  normalizeProfile,
  readStoredProfile,
  validateProfile,
} from './profile.js'
import {
  energyBreakdown,
  estimateBMR,
  estimateEER,
  estimateTDEE,
  microTargets,
} from './requirements.js'

const base = {
  age: 20,
  sex: 'female',
  heightCm: 170,
  weightKg: 65,
  activityLevel: 'moderate',
  goal: 'maintain',
  dietPreference: 'omnivore',
  restrictions: [],
  focus: 'balanced',
}

test('no weight-loss target under 18, even from an older saved profile', () => {
  assert.equal(isMinor(17), true)
  assert.equal(isMinor('17'), true)
  for (const age of [18, '', null, undefined, 'x', 0])
    assert.equal(isMinor(age), false, String(age))
  assert.deepEqual(
    goalOptionsFor(16).map((option) => option.value),
    ['maintain', 'gain'],
  )
  assert.deepEqual(
    goalOptionsFor(18).map((option) => option.value),
    ['maintain', 'lose', 'gain'],
  )
  const teen = { ...base, age: 16, goal: 'lose' }
  assert.equal(normalizeProfile(teen).goal, 'maintain')
  assert.equal(estimateTDEE(teen), estimateTDEE({ ...teen, goal: 'maintain' }))
  assert.equal(energyBreakdown(teen).adjustment, 0)
  // Adults keep their choice.
  assert.equal(normalizeProfile({ ...base, goal: 'lose' }).goal, 'lose')
  const cut = energyBreakdown({ ...base, goal: 'lose' }).adjustment
  assert.ok(cut < 0 && cut >= -500)
  assert.ok(Math.abs(estimateTDEE({ ...base, goal: 'lose' }) - (estimateTDEE(base) + cut)) <= 1)
})

test('"Prefer not to say" is valid and uses the average of the two', () => {
  const p = { ...base, sex: 'unspecified' }
  assert.deepEqual(validateProfile(p), {})
  assert.equal(normalizeProfile(p).sex, 'unspecified')
  assert.equal(readStoredProfile(JSON.stringify(p)).sex, 'unspecified')
  assert.ok(validateProfile({ ...base, sex: 'other' }).sex)
  const female = estimateBMR({ ...base, sex: 'female' })
  const male = estimateBMR({ ...base, sex: 'male' })
  assert.equal(estimateBMR(p), (female + male) / 2)
  assert.equal(
    estimateEER(p),
    Math.round(
      (estimateEER({ ...base, sex: 'female' }) + estimateEER({ ...base, sex: 'male' })) / 2,
    ),
  )
  const micros = microTargets(p)
  assert.equal(micros.iron, 13) // (18 + 8) / 2
  assert.equal(micros.vitaminC, 82.5) // (75 + 90) / 2
  assert.equal(micros.copper, 0.9)
  for (const [id, value] of Object.entries(micros))
    if (value !== null) assert.ok(Number.isFinite(value), id)
})

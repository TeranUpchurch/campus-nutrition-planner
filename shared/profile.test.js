import assert from 'node:assert/strict'
import test from 'node:test'
import { cmToFtIn, feetInchesToCm, kgToLb, lbToKg, validateProfile } from './profile.js'

test('cm become feet and inches without ever showing 12 inches', () => {
  // 182.8 cm = 71.97 in, which rounds to 6 ft 0 in, not 5 ft 12 in.
  assert.deepEqual(cmToFtIn(182.8), { feet: 6, inches: 0 })
  assert.deepEqual(cmToFtIn(152.3), { feet: 5, inches: 0 }) // 59.96 in
  assert.deepEqual(cmToFtIn(213.3), { feet: 7, inches: 0 }) // 83.98 in
  assert.deepEqual(cmToFtIn(175), { feet: 5, inches: 8.9 }) // 68.90 in
  assert.deepEqual(cmToFtIn('170.2'), { feet: 5, inches: 7 }) // 67.01 in
})

const complete = {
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
const errorsFor = (changes) => Object.keys(validateProfile({ ...complete, ...changes }))

test('age, height and weight limits include their ends', () => {
  for (const [field, below, low, high, above] of [
    ['age', 13, 14, 100, 101],
    ['heightCm', 119, 120, 230, 231],
    ['weightKg', 29, 30, 300, 301],
  ]) {
    assert.deepEqual(errorsFor({ [field]: below }), [field], `${field} ${below}`)
    assert.deepEqual(errorsFor({ [field]: low }), [], `${field} ${low}`)
    assert.deepEqual(errorsFor({ [field]: high }), [], `${field} ${high}`)
    assert.deepEqual(errorsFor({ [field]: above }), [field], `${field} ${above}`)
    assert.deepEqual(errorsFor({ [field]: String(low) }), [], `${field} '${low}'`)
  }
  assert.match(validateProfile({ ...complete, age: 13 }).age, /between 14 and 100/)
  assert.match(validateProfile({ ...complete, heightCm: 231 }).heightCm, /120-230 cm/)
  assert.match(validateProfile({ ...complete, weightKg: 29 }).weightKg, /30-300 kg/)
})

test('pounds, feet and inches convert to the same limits', () => {
  assert.ok(Math.abs(lbToKg(154) - 69.85) < 0.01)
  assert.ok(Math.abs(kgToLb(70) - 154.32) < 0.01)
  assert.ok(Math.abs(lbToKg(kgToLb(63.5)) - 63.5) < 1e-9)
  assert.deepEqual(errorsFor({ weightKg: lbToKg(66) }), ['weightKg']) // 29.9 kg
  assert.deepEqual(errorsFor({ weightKg: lbToKg(67) }), []) // 30.4 kg
  assert.deepEqual(errorsFor({ weightKg: lbToKg(661) }), []) // 299.8 kg
  assert.deepEqual(errorsFor({ weightKg: lbToKg(662) }), ['weightKg']) // 300.3 kg
  assert.equal(feetInchesToCm(5, 9), 175.26)
  assert.deepEqual(errorsFor({ heightCm: feetInchesToCm(3, 11) }), ['heightCm']) // 119.4 cm
  assert.deepEqual(errorsFor({ heightCm: feetInchesToCm(4, 0) }), []) // 121.9 cm
  assert.deepEqual(errorsFor({ heightCm: feetInchesToCm(7, 6.5) }), []) // 229.9 cm
  assert.deepEqual(errorsFor({ heightCm: feetInchesToCm(7, 7) }), ['heightCm']) // 231.1 cm
})

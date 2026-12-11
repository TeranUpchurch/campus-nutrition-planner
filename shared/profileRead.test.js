import assert from 'node:assert/strict'
import test from 'node:test'
import { PROFILE_EMPTY, normalizeProfile, readStoredProfile } from './profile.js'

test('a saved profile reads back as the same form state', () => {
  const form = {
    age: '20',
    sex: 'female',
    heightCm: '165',
    weightKg: '60',
    activityLevel: 'light',
    training: 'strength',
    goal: 'gain',
    dietPreference: 'vegan',
    restrictions: ['nuts', 'soy'],
    focus: 'balanced',
    customCalories: '2400',
    customProtein: '',
    customCarbs: '',
    customFat: '70',
  }
  const stored = JSON.stringify(normalizeProfile(form))
  assert.deepEqual(readStoredProfile(stored), {
    ...form,
    age: 20,
    heightCm: 165,
    weightKg: 60,
    customCalories: 2400,
    customFat: 70,
  })
})

test('corrupted or hand-edited profiles fall back field by field', () => {
  for (const raw of [null, '', '{', 'null', '[]', '"text"', '42'])
    assert.deepEqual(readStoredProfile(raw), PROFILE_EMPTY, String(raw))
  assert.deepEqual(
    readStoredProfile(
      JSON.stringify({
        age: 'old',
        sex: 'other',
        heightCm: -5,
        weightKg: null,
        activityLevel: 'extreme',
        goal: { lose: true },
        dietPreference: 'omnivore',
        restrictions: 'nuts',
        focus: '__proto__',
        injected: '<script>',
      }),
    ),
    PROFILE_EMPTY,
  )
  assert.deepEqual(
    readStoredProfile(JSON.stringify({ restrictions: ['nuts', 'nuts', 'unknown', 5] }))
      .restrictions,
    ['nuts'],
  )
})

test('a profile saved before the training option reads as no specific training', () => {
  const old = JSON.stringify({ age: 20, sex: 'male', heightCm: 180, weightKg: 75 })
  assert.equal(readStoredProfile(old).training, 'general')
  assert.equal(readStoredProfile(JSON.stringify({ training: 'yoga' })).training, 'general')
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { canonicalRoute } from './navigation.js'

test('case and trailing-slash variants map to the real route (issue 85)', () => {
  assert.equal(canonicalRoute('/PROFILE'), '/profile')
  assert.equal(canonicalRoute('/Meal-Plan/'), '/meal-plan')
  assert.equal(canonicalRoute('/LOG//'), '/log')
})

test('real routes and unknown paths are left alone', () => {
  assert.equal(canonicalRoute('/profile'), null)
  assert.equal(canonicalRoute('/'), null)
  assert.equal(canonicalRoute('/nope'), null)
  assert.equal(canonicalRoute('/profile/extra'), null)
})

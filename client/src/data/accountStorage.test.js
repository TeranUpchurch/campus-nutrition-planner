import assert from 'node:assert/strict'
import test from 'node:test'
import { accountStorageKey } from './accountStorage.js'

test('guest data is preserved and different accounts have separate local storage', () => {
  for (const base of ['cnp.profile.v1', 'cnp.schedule.v1', 'cnp.foodLog.v1']) {
    assert.equal(accountStorageKey(base, undefined), base)
    assert.notEqual(accountStorageKey(base, 'alice'), base)
    assert.notEqual(accountStorageKey(base, 'alice'), accountStorageKey(base, 'bob'))
    assert.equal(accountStorageKey(base, 'alice'), accountStorageKey(base, 'alice'))
  }
})

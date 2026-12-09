import assert from 'node:assert/strict'
import test from 'node:test'
import { accountStorageKey, removeAccountData } from './accountStorage.js'

function memory(entries) {
  const map = new Map(Object.entries(entries))
  return {
    get length() {
      return map.size
    },
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => map.delete(key),
    keys: () => [...map.keys()].sort(),
  }
}

test('signing out with removal clears only that account’s entries', () => {
  const storage = memory({
    'cnp.foodLog.v1.user.u1': '[]',
    'cnp.profile.v1.user.u1': '{}',
    'cnp.plan.v1.user.u1.date.2026-12-08': '{}',
    'cnp.plan.v1.user.u1.ai': 'on',
    'cnp.foodLog.v1.user.u12': '[]',
    'cnp.foodLog.v1': '[]',
    'cnp.theme.v1': 'dark',
    'cnp.school.v1': 'ucla',
    'other.app.user.u1': 'x',
  })
  assert.equal(removeAccountData(storage, 'u1'), 4)
  assert.deepEqual(storage.keys(), [
    'cnp.foodLog.v1',
    'cnp.foodLog.v1.user.u12',
    'cnp.school.v1',
    'cnp.theme.v1',
    'other.app.user.u1',
  ])
  assert.equal(removeAccountData(storage, ''), 0)
  assert.equal(accountStorageKey('cnp.notes.v1', 'u1'), 'cnp.notes.v1.user.u1')
})

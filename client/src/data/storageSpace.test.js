import assert from 'node:assert/strict'
import test from 'node:test'
import {
  STORAGE_FULL_MESSAGE,
  clearOldPlans,
  isQuotaError,
  saveFailureMessage,
  saveWithRoom,
} from './storageSpace.js'

function memoryStorage(entries = {}, capacity = Infinity) {
  const map = new Map(Object.entries(entries))
  const size = () => [...map].reduce((sum, [k, v]) => sum + k.length + v.length, 0)
  return {
    get length() {
      return map.size
    },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => map.get(key) ?? null,
    removeItem: (key) => map.delete(key),
    setItem(key, value) {
      const before = map.get(key)
      map.set(key, String(value))
      if (size() > capacity) {
        if (before === undefined) map.delete(key)
        else map.set(key, before)
        throw Object.assign(new Error('full'), { name: 'QuotaExceededError' })
      }
    },
    map,
  }
}

const now = new Date('2026-12-08T12:00:00Z')

test('only meal plans more than two weeks old are cleared, for any account', () => {
  const storage = memoryStorage({
    'cnp.plan.v1.date.2026-11-01': 'old guest plan',
    'cnp.plan.v1.user.u1.date.2026-11-20': 'old account plan',
    'cnp.plan.v1.user.u1.date.2026-11-24': 'recent',
    'cnp.plan.v1.date.2026-12-08': 'today',
    'cnp.plan.v1': 'legacy undated plan',
    'cnp.foodLog.v1': '[old food]',
    'cnp.notes.v1.date.2026-01-01': 'not a plan',
  })
  assert.equal(clearOldPlans(storage, now), 2)
  assert.deepEqual([...storage.map.keys()].sort(), [
    'cnp.foodLog.v1',
    'cnp.notes.v1.date.2026-01-01',
    'cnp.plan.v1',
    'cnp.plan.v1.date.2026-12-08',
    'cnp.plan.v1.user.u1.date.2026-11-24',
  ])
})

test('a full browser clears old plans and retries; otherwise the error stands', () => {
  const plan = 'p'.repeat(60)
  const storage = memoryStorage({ 'cnp.plan.v1.date.2026-10-01': plan }, 120)
  assert.equal(saveWithRoom('cnp.foodLog.v1', 'f'.repeat(50), { storage, now }), 1)
  assert.equal(storage.getItem('cnp.foodLog.v1').length, 50)
  assert.throws(() => saveWithRoom('cnp.notes.v1', 'n'.repeat(200), { storage, now }), {
    name: 'QuotaExceededError',
  })
  const broken = {
    setItem: () => {
      throw new Error('denied')
    },
  }
  assert.throws(() => saveWithRoom('k', 'v', { storage: broken, now }), { message: 'denied' })
})

test('the save message is specific only when storage is full', () => {
  assert.ok(isQuotaError({ name: 'QuotaExceededError' }))
  assert.ok(isQuotaError({ name: 'NS_ERROR_DOM_QUOTA_REACHED' }))
  assert.ok(!isQuotaError(new Error('SecurityError')))
  assert.equal(saveFailureMessage({ code: 22 }, 'x'), STORAGE_FULL_MESSAGE)
  assert.equal(saveFailureMessage(new Error('other'), 'x'), 'x')
})

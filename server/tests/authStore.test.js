const assert = require('node:assert/strict')
const test = require('node:test')
const authStore = require('../src/services/authStore')
const User = require('../src/models/User')
const Session = require('../src/models/Session')
const SyncRecord = require('../src/models/SyncRecord')
const SyncCounter = require('../src/models/SyncCounter')

test('deleting an account clears synced data again after the user is gone', async (t) => {
  const calls = []
  for (const [name, model, method] of [
    ['records', SyncRecord, 'deleteMany'],
    ['counter', SyncCounter, 'deleteMany'],
    ['sessions', Session, 'deleteMany'],
    ['user', User, 'deleteOne'],
  ]) {
    t.mock.method(model, method, async (filter) => {
      calls.push([name, filter])
      return { deletedCount: 0 }
    })
  }
  await authStore.deleteAccount('u1')
  const names = calls.map(([name]) => name)
  const userAt = names.indexOf('user')
  assert.ok(userAt >= 0)
  // A sync push from another device can write after the first sweep; the second catches it.
  assert.ok(names.slice(userAt + 1).includes('records'))
  assert.ok(names.slice(userAt + 1).includes('counter'))
  assert.ok(names.slice(0, userAt).includes('records'))
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { LAST_USER_KEY, readLastUser, rememberUser } from './lastUser.js'

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
    data,
  }
}

test('remembers only id, name and email, and forgets on a null user', () => {
  const storage = memoryStorage()
  rememberUser(storage, { id: 'u1', name: 'Sam', email: 'sam@example.com', token: 'x' })
  assert.deepEqual(JSON.parse(storage.data.get(LAST_USER_KEY)), {
    id: 'u1',
    name: 'Sam',
    email: 'sam@example.com',
  })
  assert.deepEqual(readLastUser(storage), { id: 'u1', name: 'Sam', email: 'sam@example.com' })
  rememberUser(storage, null)
  assert.equal(readLastUser(storage), null)
})

test('ignores missing, corrupt or odd values', () => {
  assert.equal(readLastUser(memoryStorage()), null)
  assert.equal(readLastUser(memoryStorage({ [LAST_USER_KEY]: '{oops' })), null)
  assert.equal(readLastUser(memoryStorage({ [LAST_USER_KEY]: '{"id":42}' })), null)
  assert.deepEqual(readLastUser(memoryStorage({ [LAST_USER_KEY]: '{"id":"u2"}' })), {
    id: 'u2',
    name: '',
    email: '',
  })
})

test('a storage that throws never breaks the app', () => {
  const broken = {
    getItem() {
      throw new Error('blocked')
    },
    setItem() {
      throw new Error('blocked')
    },
    removeItem() {
      throw new Error('blocked')
    },
  }
  assert.equal(readLastUser(broken), null)
  assert.doesNotThrow(() => rememberUser(broken, { id: 'u1' }))
})

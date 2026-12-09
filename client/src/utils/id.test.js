import assert from 'node:assert/strict'
import test from 'node:test'
import { webcrypto } from 'node:crypto'
import { newId } from './id.js'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

test('uses crypto.randomUUID when the browser has it', () => {
  assert.equal(newId({ randomUUID: () => 'from-browser' }), 'from-browser')
})

test('falls back to getRandomValues, then Math.random, with valid unique v4 ids', () => {
  const withoutRandomUUID = { getRandomValues: (bytes) => webcrypto.getRandomValues(bytes) }
  for (const api of [withoutRandomUUID, undefined, {}]) {
    const ids = new Set(Array.from({ length: 200 }, () => newId(api)))
    assert.equal(ids.size, 200)
    for (const id of ids) assert.match(id, UUID_V4)
  }
})

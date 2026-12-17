const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const { once } = require('node:events')
const { createSyncRouter } = require('../src/routes/syncRoutes')

const NOW = new Date('2026-12-08T18:00:00Z')
const TODAY = '2026-12-08'

/** The same methods as services/syncStore.js, in memory. */
function memoryStore() {
  const records = new Map()
  const counters = new Map()
  const deletedAccounts = new Set()
  const key = (userId, kind, recordId) => `${userId}|${kind}|${recordId}`
  const copy = (record) => record && structuredClone(record)
  return {
    records,
    counters,
    deletedAccounts,
    ready: async () => {},
    async nextSeq(userId) {
      const seq = (counters.get(userId) ?? 0) + 1
      counters.set(userId, seq)
      return seq
    },
    currentSeq: async (userId) => counters.get(userId) ?? 0,
    find: async (userId, kind, recordId) => copy(records.get(key(userId, kind, recordId))) ?? null,
    countLive: async (userId) =>
      [...records.values()].filter((r) => r.userId === userId && r.data !== null).length,
    async putIfNewer(userId, record) {
      const at = key(userId, record.kind, record.recordId)
      const existing = records.get(at)
      if (existing && !(existing.changedAt < record.changedAt)) return false
      records.set(at, { ...structuredClone(record), userId })
      return true
    },
    listAfter: async (userId, after, limit) =>
      [...records.values()]
        .filter((r) => r.userId === userId && r.seq > after)
        .sort((a, b) => a.seq - b.seq)
        .slice(0, limit)
        .map(copy),
    async pruneBefore(userId, day) {
      for (const [at, r] of records)
        if (r.userId === userId && r.day && r.day < day) records.delete(at)
    },
    async deleteAll(userId) {
      // Like syncStore.deleteAll, the change counter is kept.
      for (const [at, r] of records) if (r.userId === userId) records.delete(at)
    },
    accountExists: async (userId) => !deletedAccounts.has(userId),
    async deleteAccountData(userId) {
      for (const [at, r] of records) if (r.userId === userId) records.delete(at)
      counters.delete(userId)
    },
  }
}

async function fixture(t, options = {}) {
  const store = options.store || memoryStore()
  const clock = { now: NOW }
  const app = express()
  // Stand-in sign-in: the X-Test-User header names the account; none is a guest.
  const authorize = (req, res, next) => {
    const id = req.get('X-Test-User')
    if (!id) return res.status(401).json({ message: 'Please sign in to continue.' })
    req.user = { id }
    next()
  }
  app.use(
    '/api/sync',
    createSyncRouter({ store, authorize, enabled: true, now: () => clock.now, ...options }),
  )
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const base = `http://127.0.0.1:${server.address().port}/api/sync`
  const request = (path, { user, body, method, headers = {} } = {}) =>
    fetch(`${base}${path}`, {
      method: method ?? (body === undefined ? 'GET' : 'POST'),
      headers: {
        'Content-Type': 'application/json',
        'X-CNP-Request': '1',
        ...(user ? { 'X-Test-User': user } : {}),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  const push = async (user, changes) => {
    const response = await request('/', { user, body: { changes } })
    assert.equal(response.status, 200)
    return (await response.json()).results
  }
  const pull = async (user, after = 0) => {
    const response = await request(`/?after=${after}`, { user })
    assert.equal(response.status, 200)
    return response.json()
  }
  return { request, push, pull, store, clock }
}

const water = (date, cups, changedAt = '2026-12-08T17:00:00Z') => ({
  kind: 'water',
  recordId: date,
  data: cups,
  changedAt,
})
const food = (id, extra = {}, changedAt = '2026-12-08T17:00:00Z') => ({
  kind: 'food',
  recordId: id,
  changedAt,
  data: {
    id,
    name: 'Oatmeal',
    date: TODAY,
    meal: 'breakfast',
    source: 'manual',
    servings: 1,
    serving: '1 cup',
    ingredients: '',
    nutrients: { calories: 182 },
    ...extra,
  },
})

test('sync is off unless enabled, except its status', async (t) => {
  const { request } = await fixture(t, { enabled: false })
  assert.deepEqual(await (await request('/status')).json(), { enabled: false })
  assert.equal((await request('/', { user: 'u1' })).status, 404)
  assert.equal((await request('/', { user: 'u1', body: { changes: [] } })).status, 404)
})

test('guests and requests without the app header are refused', async (t) => {
  const { request } = await fixture(t)
  assert.deepEqual(await (await request('/status')).json(), { enabled: true })
  assert.equal((await request('/')).status, 401)
  assert.equal((await request('/', { body: { changes: [water(TODAY, 1)] } })).status, 401)
  const noHeader = await request('/', {
    user: 'u1',
    body: { changes: [water(TODAY, 1)] },
    headers: { 'X-CNP-Request': '' },
  })
  assert.equal(noHeader.status, 403)
})

test('one device pushes; another pulls exactly what changed since its cursor', async (t) => {
  const { push, pull } = await fixture(t)
  const results = await push('u1', [water(TODAY, 3), food('f1')])
  assert.deepEqual(
    results.map((result) => result.status),
    ['accepted', 'accepted'],
  )
  const first = await pull('u1')
  assert.deepEqual(
    first.records.map((record) => [record.kind, record.recordId, record.data?.name ?? record.data]),
    [
      ['water', TODAY, 3],
      ['food', 'f1', 'Oatmeal'],
    ],
  )
  assert.equal(first.more, false)
  await push('u1', [water(TODAY, 4, '2026-12-08T17:05:00Z')])
  const second = await pull('u1', first.cursor)
  assert.deepEqual(
    second.records.map((record) => record.data),
    [4],
  )
  assert.deepEqual((await pull('u1', second.cursor)).records, [])
})

test('accounts never see or change each other’s records', async (t) => {
  const { push, pull } = await fixture(t)
  await push('alice', [water(TODAY, 2)])
  await push('bob', [water(TODAY, 7, '2026-12-08T17:30:00Z')])
  assert.deepEqual(
    (await pull('alice')).records.map((record) => record.data),
    [2],
  )
  assert.deepEqual(
    (await pull('bob')).records.map((record) => record.data),
    [7],
  )
})

test('the later edit wins; ties and older edits keep the stored one', async (t) => {
  const { push, pull } = await fixture(t)
  await push('u1', [water(TODAY, 3, '2026-12-08T17:00:00Z')])
  const older = await push('u1', [water(TODAY, 1, '2026-12-08T16:00:00Z')])
  assert.equal(older[0].status, 'kept-newer')
  assert.equal(older[0].record.data, 3, 'the device learns the kept value')
  const tie = await push('u1', [water(TODAY, 5, '2026-12-08T17:00:00Z')])
  assert.equal(tie[0].status, 'kept-newer')
  const newer = await push('u1', [water(TODAY, 6, '2026-12-08T17:10:00Z')])
  assert.equal(newer[0].status, 'accepted')
  assert.deepEqual(
    (await pull('u1')).records.map((record) => record.data),
    [6],
  )
})

test('a clock set in the future cannot win forever', async (t) => {
  const { push, clock } = await fixture(t)
  const [result] = await push('u1', [water(TODAY, 9, '2030-01-01T00:00:00Z')])
  assert.equal(result.status, 'accepted')
  assert.equal(result.changedAt, '2026-12-08T18:05:00.000Z', 'clamped to server time + 5 min')
  // Ten minutes later, an honest device's edit wins over the far-future one.
  clock.now = new Date('2026-12-08T18:10:00Z')
  const later = await push('u1', [water(TODAY, 2, '2026-12-08T18:10:00Z')])
  assert.equal(later[0].status, 'accepted')
})

test('deletes spread as tombstones, and a later edit brings the entry back', async (t) => {
  const { push, pull } = await fixture(t)
  await push('u1', [food('f1')])
  await push('u1', [
    { kind: 'food', recordId: 'f1', data: null, changedAt: '2026-12-08T17:10:00Z' },
  ])
  assert.deepEqual(
    (await pull('u1')).records.map((record) => [record.recordId, record.data]),
    [['f1', null]],
  )
  await push('u1', [food('f1', { name: 'Granola' }, '2026-12-08T17:20:00Z')])
  assert.equal((await pull('u1')).records[0].data.name, 'Granola')
})

test('invalid, unknown, too-old and over-limit records are refused one by one', async (t) => {
  const { push } = await fixture(t, { recordLimit: 2 })
  const results = await push('u1', [
    water(TODAY, 2),
    { kind: 'plan', recordId: 'p', data: {}, changedAt: '2026-12-08T17:00:00Z' },
    food('f1', { meal: 'brunch' }),
    water('2026-09-01', 2),
    { kind: 'food', recordId: 'f2' },
    food('f3'),
    food('f4'),
    water(TODAY, 3, '2026-12-08T17:01:00Z'),
  ])
  assert.deepEqual(
    results.map((result) => result.reason ?? result.status),
    ['accepted', 'kind', 'invalid', 'too-old', 'accepted', 'accepted', 'full', 'accepted'],
  )
})

test('bad requests get a 400', async (t) => {
  const { request } = await fixture(t)
  for (const body of [{}, { changes: [] }, { changes: 'x' }, { changes: Array(201).fill({}) }]) {
    assert.equal((await request('/', { user: 'u1', body })).status, 400)
  }
  for (const after of ['-1', '1.5', 'abc']) {
    assert.equal((await request(`/?after=${after}`, { user: 'u1' })).status, 400)
  }
})

test('pulling pages through many records and prunes entries past the history cap', async (t) => {
  const { push, pull, store } = await fixture(t)
  const changes = Array.from({ length: 200 }, (_, index) => food(`f${index}`))
  for (let round = 0; round < 3; round++)
    await push(
      'u1',
      changes.map((change) => ({
        ...change,
        recordId: `${change.recordId}-${round}`,
        data: { ...change.data, id: `${change.recordId}-${round}` },
      })),
    )
  const first = await pull('u1')
  assert.equal(first.records.length, 500)
  assert.equal(first.more, true)
  const second = await pull('u1', first.cursor)
  assert.equal(second.records.length, 100)
  assert.equal(second.more, false)
  // A record from before the cap (stored when it was still recent) is pruned on pull.
  store.records.set('u1|water|2026-08-01', {
    userId: 'u1',
    kind: 'water',
    recordId: '2026-08-01',
    day: '2026-08-01',
    data: 1,
    changedAt: new Date('2026-08-01'),
    seq: 9999,
  })
  await pull('u1')
  assert.equal(store.records.has('u1|water|2026-08-01'), false)
})

test('deleting the server copy removes only this account’s records', async (t) => {
  const { request, push, pull } = await fixture(t)
  await push('u1', [water(TODAY, 2)])
  await push('u2', [water(TODAY, 5)])
  assert.equal((await request('/', { user: 'u1', method: 'DELETE', body: {} })).status, 204)
  assert.deepEqual((await pull('u1')).records, [])
  assert.equal((await pull('u2')).records.length, 1)
  const noHeader = await request('/', {
    user: 'u2',
    method: 'DELETE',
    body: {},
    headers: { 'X-CNP-Request': '' },
  })
  assert.equal(noHeader.status, 403)
})

test('an account deleted while its push is running keeps nothing on the server', async (t) => {
  const store = memoryStore()
  const nextSeq = store.nextSeq
  // Another device deletes the account between the first and second change.
  store.nextSeq = async (userId) => {
    const seq = await nextSeq(userId)
    if (seq === 2) {
      store.deletedAccounts.add(userId)
      await store.deleteAccountData(userId)
    }
    return seq
  }
  const { request } = await fixture(t, { store })
  await request('/', { user: 'u2', body: { changes: [water(TODAY, 5)] } })
  const response = await request('/', {
    user: 'u1',
    body: { changes: [water(TODAY, 1), food('f1'), food('f2')] },
  })
  assert.equal(response.status, 200)
  assert.equal(
    [...store.records.values()].some((r) => r.userId === 'u1'),
    false,
  )
  assert.equal(store.counters.has('u1'), false)
  assert.equal(store.records.has(`u2|water|${TODAY}`), true)
})

test('edits do not use up the entry cap, and deletions free room in the same push', async (t) => {
  const { push } = await fixture(t, { recordLimit: 3 })
  await push('u1', [food('a'), food('b')])
  const later = '2026-12-08T17:30:00Z'
  const edited = await push('u1', [food('a', { name: 'Granola' }, later), food('c')])
  assert.deepEqual(
    edited.map((result) => result.reason ?? result.status),
    ['accepted', 'accepted'],
  )
  // Now full (a, b, c). Deleting one makes room for one more, and only one.
  const swapped = await push('u1', [
    food('b', { name: 'Toast' }, later),
    { kind: 'food', recordId: 'a', data: null, changedAt: '2026-12-08T17:40:00Z' },
    { kind: 'food', recordId: 'never-stored', data: null, changedAt: later },
    food('d'),
    food('e'),
  ])
  assert.deepEqual(
    swapped.map((result) => result.reason ?? result.status),
    ['accepted', 'accepted', 'accepted', 'accepted', 'full'],
  )
})

test('deleting the server copy keeps the change counter, so other devices’ cursors stay valid', async (t) => {
  const { request, push } = await fixture(t)
  const [first] = await push('u1', [water(TODAY, 2)])
  assert.equal((await request('/', { user: 'u1', method: 'DELETE', body: {} })).status, 204)
  const [again] = await push('u1', [water(TODAY, 3, '2026-12-08T17:05:00Z')])
  assert.ok(again.seq > first.seq)
})

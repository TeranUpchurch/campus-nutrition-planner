const assert = require('node:assert/strict')
const test = require('node:test')
const { connectWithRetry, retryDelayMs } = require('../src/config/db')

test('retry waits start at 5 s, double, and stop growing at 60 s', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 10].map(retryDelayMs),
    [5000, 10000, 20000, 40000, 60000, 60000, 60000],
  )
})

test('a failed first connection is retried until it succeeds', async () => {
  let attempts = 0
  const waits = []
  const warnings = []
  const connection = { name: 'test' }
  const result = await connectWithRetry({
    connect: async () => {
      attempts += 1
      if (attempts < 4) throw new Error('querySrv ETIMEOUT')
      return connection
    },
    wait: async (ms) => waits.push(ms),
    warn: (message) => warnings.push(message),
  })
  assert.equal(result, connection)
  assert.equal(attempts, 4)
  assert.deepEqual(waits, [5000, 10000, 20000])
  assert.equal(warnings.length, 3)
  assert.match(warnings[0], /querySrv ETIMEOUT/)
  assert.match(warnings[0], /5 s/)
})

test('a connection that works the first time does not wait', async () => {
  const waits = []
  await connectWithRetry({
    connect: async () => ({}),
    wait: async (ms) => waits.push(ms),
    warn: () => {},
  })
  assert.deepEqual(waits, [])
})

test('retries stop once shutdown has begun', async () => {
  let attempts = 0
  let stopped = false
  const result = await connectWithRetry({
    connect: async () => {
      attempts += 1
      throw new Error('down')
    },
    wait: async () => {
      stopped = true
    },
    warn: () => {},
    isStopped: () => stopped,
  })
  assert.equal(result, null)
  assert.equal(attempts, 1)
})

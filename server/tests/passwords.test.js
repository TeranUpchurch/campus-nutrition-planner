const assert = require('node:assert/strict')
const test = require('node:test')
const { createLimiter } = require('../src/services/passwords')

const deferred = () => {
  let resolve
  const promise = new Promise((done) => (resolve = done))
  return { promise, resolve }
}
const tick = () => new Promise((resolve) => setImmediate(resolve))

test('at most `concurrency` hashes run at once; the rest wait their turn in order', async () => {
  const run = createLimiter({ concurrency: 2, maxQueue: 10 })
  const gates = Array.from({ length: 5 }, deferred)
  let running = 0
  let peak = 0
  const order = []
  const results = gates.map((gate, index) =>
    run(async () => {
      running += 1
      peak = Math.max(peak, running)
      order.push(index)
      await gate.promise
      running -= 1
      return index
    }),
  )
  await tick()
  assert.deepEqual(run.stats(), { active: 2, queued: 3 })
  for (const gate of gates) {
    gate.resolve()
    await tick()
  }
  assert.deepEqual(await Promise.all(results), [0, 1, 2, 3, 4])
  assert.equal(peak, 2)
  assert.deepEqual(order, [0, 1, 2, 3, 4])
  assert.deepEqual(run.stats(), { active: 0, queued: 0 })
})

test('a full queue fails fast with a 503, and a failing task frees its slot', async () => {
  const run = createLimiter({ concurrency: 1, maxQueue: 1 })
  const gate = deferred()
  const first = run(() => gate.promise)
  const second = run(async () => 'second')
  await assert.rejects(
    run(async () => 'third'),
    { statusCode: 503, code: 'HASH_BUSY' },
  )
  gate.resolve('first')
  assert.equal(await first, 'first')
  assert.equal(await second, 'second')
  await assert.rejects(
    run(async () => {
      throw new Error('scrypt failed')
    }),
    /scrypt failed/,
  )
  assert.equal(await run(async () => 'after failure'), 'after failure')
  assert.deepEqual(run.stats(), { active: 0, queued: 0 })
})

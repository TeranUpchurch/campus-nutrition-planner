const assert = require('node:assert/strict')
const { once } = require('node:events')
const test = require('node:test')
const express = require('express')
const commonFoodRoutes = require('../src/routes/commonFoodRoutes')

test('burger searches surface generic and double cheeseburgers on the first page', async (t) => {
  const app = express()
  app.use('/api', commonFoodRoutes)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const url = `http://127.0.0.1:${server.address().port}/api/common-foods`
  const search = async (query) => {
    const response = await fetch(`${url}?q=${encodeURIComponent(query)}`)
    assert.equal(response.status, 200)
    const { foods } = await response.json()
    return foods.map((food) => food.name)
  }

  for (const query of ['burger', 'burgers']) {
    const names = await search(query)
    assert.ok(names.includes('Cheeseburger'))
    assert.ok(names.includes('Hamburger'))
    assert.ok(names.includes('Double cheeseburger, on white bun, 2 medium patties'))
    assert.ok(!names.some((name) => name.includes('Limburger')))
  }
  assert.match((await search('double burger'))[0], /^Double (cheese|ham)burger/)
  assert.equal((await search('cheese burger'))[0], 'Cheeseburger')
  assert.equal((await search('cheese pizza'))[0], 'Cheese pizza (restaurant style)')
  // Repeated (cached) searches return exactly the same results, whatever the spelling.
  assert.deepEqual(await search('Cheese  Pizza'), await search('cheese pizza'))
  assert.deepEqual(await search('burger'), await search('burger'))
})

test('the catalog loads once, on first use, and a failed read is retried', async () => {
  const { loadCatalog, resetCatalogForTests } = commonFoodRoutes
  resetCatalogForTests()
  let reads = 0
  const line = JSON.stringify({ id: 2709224, name: 'Bananas, raw', nutrients: {} })
  const read = async () => {
    reads += 1
    return line + '\n'
  }
  const [first, second] = await Promise.all([loadCatalog({ read }), loadCatalog({ read })])
  assert.equal(reads, 1)
  assert.equal(first, second)
  assert.deepEqual(
    first.featured.map((food) => food.name),
    ['Banana, raw'],
  )

  resetCatalogForTests()
  await assert.rejects(
    loadCatalog({
      read: async () => {
        throw new Error('disk unavailable')
      },
    }),
    /disk unavailable/,
  )
  // The failure is not cached: the next call reads again.
  assert.equal((await loadCatalog({ read })).entries.length, 1)
  assert.equal(reads, 2)
  resetCatalogForTests()
})

test('a catalog read error is a generic 500, and the next search works', async (t) => {
  const { loadCatalog, resetCatalogForTests } = commonFoodRoutes
  const errorHandler = require('../src/middleware/errorHandler')
  const app = express()
  app.use('/api', commonFoodRoutes)
  app.use(errorHandler)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const url = `http://127.0.0.1:${server.address().port}/api/common-foods?q=apple`
  const errors = t.mock.method(console, 'error', () => {})

  resetCatalogForTests()
  const failing = loadCatalog({
    read: () => new Promise((_, reject) => setTimeout(() => reject(new Error('EIO /secret')), 50)),
  }).catch(() => {})
  const response = await fetch(url)
  await failing
  assert.equal(response.status, 500)
  // The message is fixed text (development also adds a stack; production does not).
  assert.equal(
    (await response.json()).message,
    'Something went wrong on our side. Please try again.',
  )
  assert.equal(errors.mock.callCount(), 1)

  const retry = await fetch(url)
  assert.equal(retry.status, 200)
  assert.ok((await retry.json()).foods.some((food) => food.name === 'Apple, raw'))
})

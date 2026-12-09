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
})

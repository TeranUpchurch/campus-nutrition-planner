const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const { listen } = require('./helpers')
const { createBarcodeService } = require('../src/services/barcodeService')
const { createBarcodeRouter } = require('../src/routes/barcodeRoutes')

const product = {
  status: 1,
  product: {
    product_name: 'Granola bar',
    brands: 'Trail Co',
    serving_size: '40 g',
    serving_quantity: 40,
    nutriments: { 'energy-kcal_100g': 450, proteins_100g: 10 },
  },
}
const reply = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

function fakeFetch(handler) {
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push({ url, options })
    return handler(url)
  }
  return { calls, fetchImpl }
}

async function app(t, service) {
  const server = express()
  server.use('/api', createBarcodeRouter({ service }))
  return listen(t, server)
}

test('a product is looked up once, converted, and cached', async (t) => {
  const { calls, fetchImpl } = fakeFetch(() => reply(200, product))
  const base = await app(t, createBarcodeService({ fetchImpl }))
  const first = await fetch(`${base}/api/barcode/036000291452`)
  assert.equal(first.status, 200)
  const { food } = await first.json()
  assert.equal(food.name, 'Granola bar (Trail Co)')
  assert.equal(food.serving, '40 g')
  assert.deepEqual(food.nutrients, { calories: 180, protein: 4 })
  await fetch(`${base}/api/barcode/036000291452`)
  assert.equal(calls.length, 1)
  assert.match(
    calls[0].url,
    /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/036000291452\.json\?fields=/,
  )
  assert.equal(calls[0].options.redirect, 'error')
  assert.match(calls[0].options.headers['User-Agent'], /^CampusNutritionPlanner\//)
})

test('invalid codes never reach Open Food Facts', async (t) => {
  const { calls, fetchImpl } = fakeFetch(() => reply(200, product))
  const base = await app(t, createBarcodeService({ fetchImpl }))
  for (const code of ['123', '036000291453', 'abc', '%2e%2e%2fetc']) {
    const response = await fetch(`${base}/api/barcode/${code}`)
    assert.equal(response.status, 400, code)
  }
  assert.equal(calls.length, 0)
})

test('unknown products are 404; products without nutrition count as unknown', async (t) => {
  let body = { status: 0 }
  const { fetchImpl } = fakeFetch(() => reply(200, body))
  const base = await app(t, createBarcodeService({ fetchImpl }))
  assert.equal((await fetch(`${base}/api/barcode/036000291452`)).status, 404)
  body = { status: 1, product: { product_name: 'Water' } }
  assert.equal((await fetch(`${base}/api/barcode/96385074`)).status, 404)
  const notFound = fakeFetch(() => reply(404, {}))
  const other = await app(t, createBarcodeService({ fetchImpl: notFound.fetchImpl }))
  assert.equal((await fetch(`${other}/api/barcode/036000291452`)).status, 404)
})

test('upstream failures are a generic 503 and are not cached', async (t) => {
  let fail = true
  const { calls, fetchImpl } = fakeFetch(() =>
    fail ? reply(500, { secret: 'x' }) : reply(200, product),
  )
  const base = await app(t, createBarcodeService({ fetchImpl }))
  const warn = console.warn
  console.warn = () => {}
  t.after(() => {
    console.warn = warn
  })
  const failed = await fetch(`${base}/api/barcode/036000291452`)
  assert.equal(failed.status, 503)
  assert.doesNotMatch(await failed.text(), /secret/)
  fail = false
  assert.equal((await fetch(`${base}/api/barcode/036000291452`)).status, 200)
  assert.equal(calls.length, 2)
})

test('oversized upstream replies are refused', async (t) => {
  const { fetchImpl } = fakeFetch(() => reply(200, { ...product, junk: 'x'.repeat(300 * 1024) }))
  const base = await app(t, createBarcodeService({ fetchImpl }))
  const warn = console.warn
  console.warn = () => {}
  t.after(() => {
    console.warn = warn
  })
  assert.equal((await fetch(`${base}/api/barcode/036000291452`)).status, 503)
})

test('lookups are rate limited per client', async (t) => {
  const { fetchImpl } = fakeFetch(() => reply(200, product))
  const base = await app(t, createBarcodeService({ fetchImpl }))
  const statuses = []
  for (let index = 0; index < 22; index += 1)
    statuses.push((await fetch(`${base}/api/barcode/036000291452`)).status)
  assert.equal(statuses.filter((status) => status === 429).length, 2)
})

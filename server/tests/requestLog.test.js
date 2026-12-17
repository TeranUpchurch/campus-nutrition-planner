const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const { requestLog } = require('../src/middleware/requestLog')
const { listen } = require('./helpers')

const PRIVATE = ['alex@example.com', 'Alex Chen', 'hunter2-secret', '203.0.113.9', 'cnp_session']

async function fixture(t) {
  const lines = []
  const app = express()
  app.set('trust proxy', 1)
  const middleware = requestLog({ log: (line) => lines.push(JSON.parse(line)) })
  app.use(middleware)
  app.use(express.json())
  app.post('/api/auth/login', (req, res) => res.status(401).json({ message: 'no' }))
  app.get('/api/limited', (req, res) => res.status(429).json({ message: 'slow down' }))
  app.get('/api/ok', (req, res) => res.json({ ok: true }))
  app.get('/api/broken', (req, res) => res.status(500).json({ message: 'x' }))
  const base = await listen(t, app)
  return { base, lines, middleware }
}

test('a 429 is logged with a request id and no personal data (plan task S21)', async (t) => {
  const { base, lines, middleware } = await fixture(t)
  const response = await fetch(`${base}/api/limited?q=alex@example.com`, {
    headers: { 'X-Forwarded-For': '203.0.113.9', Cookie: 'cnp_session=abc' },
  })
  assert.equal(response.status, 429)
  const id = response.headers.get('x-request-id')
  assert.match(id, /^[0-9a-f-]{36}$/)
  assert.equal(lines.length, 1)
  assert.deepEqual(
    { ...lines[0], client: typeof lines[0].client },
    {
      event: 'http',
      level: 'warn',
      status: 429,
      method: 'GET',
      path: '/api/limited',
      requestId: id,
      client: 'string',
      count: 1,
    },
  )
  assert.match(lines[0].client, /^[0-9a-f]{12}$/)
  for (const value of PRIVATE) assert.ok(!JSON.stringify(lines).includes(value), value)
  assert.deepEqual(middleware.counters(), { 429: 1 })
})

test('failed sign-ins are logged without the body; successes are not logged', async (t) => {
  const { base, lines, middleware } = await fixture(t)
  await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'alex@example.com',
      password: 'hunter2-secret',
      name: 'Alex Chen',
    }),
  })
  await fetch(`${base}/api/ok`)
  await fetch(`${base}/api/broken`)
  assert.deepEqual(
    lines.map(({ status, level }) => [status, level]),
    [
      [401, 'warn'],
      [500, 'error'],
    ],
  )
  for (const value of PRIVATE) assert.ok(!JSON.stringify(lines).includes(value), value)
  assert.deepEqual(middleware.counters(), { 401: 1, 500: 1 })
})

test('a well-formed proxy request id is reused; anything else is replaced', async (t) => {
  const { base } = await fixture(t)
  const netlify = await fetch(`${base}/api/ok`, {
    headers: { 'X-Nf-Request-Id': '01HZX5K2ABCDEF', 'X-Request-Id': 'client-chosen-id' },
  })
  assert.equal(netlify.headers.get('x-request-id'), '01HZX5K2ABCDEF')
  const render = await fetch(`${base}/api/ok`, { headers: { 'Rndr-Id': 'rndr-0123456789' } })
  assert.equal(render.headers.get('x-request-id'), 'rndr-0123456789')
  for (const bad of ['short', 'has spaces in it', '<script>alert(1)</script>', 'x'.repeat(81)]) {
    const response = await fetch(`${base}/api/ok`, { headers: { 'X-Nf-Request-Id': bad } })
    assert.notEqual(response.headers.get('x-request-id'), bad)
  }
})

test('a request id chosen by the client is ignored, so it cannot forge log lines', async (t) => {
  const { base } = await fixture(t)
  const response = await fetch(`${base}/api/ok`, {
    headers: { 'X-Request-Id': 'client-chosen-id' },
  })
  const id = response.headers.get('x-request-id')
  assert.notEqual(id, 'client-chosen-id')
  assert.match(id, /^[0-9a-f-]{36}$/)
})

test('the same client gets the same key within a run, different clients differ', async (t) => {
  const { base, lines } = await fixture(t)
  for (const ip of ['203.0.113.9', '203.0.113.9', '198.51.100.7']) {
    await fetch(`${base}/api/limited`, { headers: { 'X-Forwarded-For': ip } })
  }
  const [first, second, third] = lines.map((line) => line.client)
  assert.equal(first, second)
  assert.notEqual(first, third)
})

const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const app = require('../src/app')
const env = require('../src/config/env')
const { requireTrustedWrite } = require('../src/middleware/requireTrustedWrite')
const { publicRateLimit } = require('../src/middleware/publicRateLimit')
const { listen } = require('./helpers')

test('API responses carry security headers and hide the framework', async (t) => {
  const base = await listen(t, app)
  const response = await fetch(`${base}/api/not-a-route`)
  assert.equal(response.status, 404)
  const header = (name) => response.headers.get(name)
  assert.equal(header('x-content-type-options'), 'nosniff')
  assert.equal(header('x-frame-options'), 'SAMEORIGIN')
  assert.equal(header('referrer-policy'), 'no-referrer')
  assert.match(header('content-security-policy'), /default-src 'none'/)
  assert.match(header('content-security-policy'), /frame-ancestors 'none'/)
  assert.equal(header('x-powered-by'), null)
})

test('the root answers that the API is up without listing endpoints', async (t) => {
  const base = await listen(t, app)
  const response = await fetch(`${base}/`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { message: 'API is running.' })
})

test('the app trusts exactly the configured number of proxy hops', () => {
  assert.equal(app.get('trust proxy'), env.TRUST_PROXY)
  assert.notEqual(app.get('trust proxy'), true)
})

test('every state-changing router in the real app rejects unverified writes', async (t) => {
  const base = await listen(t, app)
  for (const path of [
    '/api/auth/login',
    '/api/auth/signup',
    '/api/auth/logout',
    '/api/plans/generate',
  ]) {
    const noHeader = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
    assert.equal(noHeader.status, 403, `${path} without X-CNP-Request`)
    const wrongOrigin = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CNP-Request': '1',
        Origin: 'https://evil.example',
      },
      body: '{}',
    })
    assert.equal(wrongOrigin.status, 403, `${path} from another origin`)
  }
})

test('the public health check reports only status and database state', async (t) => {
  const base = await listen(t, app)
  const response = await fetch(`${base}/api/health`)
  const body = await response.json()
  assert.deepEqual(Object.keys(body).sort(), ['database', 'status'])
  assert.equal(response.headers.get('cache-control'), 'no-store')
})

test('public read routes are rate limited per client', async (t) => {
  const limited = express()
  limited.use('/api/dining', publicRateLimit({ limit: 2 }))
  limited.get('/api/dining/schools', (req, res) => res.json({ ok: true }))
  const base = await listen(t, limited)
  assert.equal((await fetch(`${base}/api/dining/schools`)).status, 200)
  assert.equal((await fetch(`${base}/api/dining/schools`)).status, 200)
  const blocked = await fetch(`${base}/api/dining/schools`)
  assert.equal(blocked.status, 429)
  assert.match((await blocked.json()).message, /wait a minute/)
  assert.ok(blocked.headers.get('retry-after'))
})

test('the real app applies the public limiter to dining routes', async (t) => {
  const base = await listen(t, app)
  const response = await fetch(`${base}/api/dining/schools`)
  assert.equal(response.status, 200)
  assert.match(response.headers.get('ratelimit-policy') || '', /120/)
})

test('requireTrustedWrite allows reads and verified JSON writes only', async (t) => {
  const router = express()
  router.use(requireTrustedWrite({ clientOrigin: 'https://site.example' }))
  router.all('/x', (req, res) => res.json({ ok: true }))
  const base = await listen(t, router)
  const send = (method, headers = {}) =>
    fetch(`${base}/x`, { method, headers, ...(method === 'GET' ? {} : { body: '{}' }) })
  const good = { 'Content-Type': 'application/json', 'X-CNP-Request': '1' }

  assert.equal((await send('GET')).status, 200)
  assert.equal((await send('POST', good)).status, 200)
  assert.equal((await send('POST', { ...good, Origin: 'https://site.example' })).status, 200)
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    assert.equal((await send(method, { 'Content-Type': 'application/json' })).status, 403)
  }
  assert.equal((await send('POST', { ...good, 'X-CNP-Request': '0' })).status, 403)
  assert.equal((await send('POST', { ...good, 'Content-Type': 'text/plain' })).status, 403)
  assert.equal((await send('POST', { ...good, Origin: 'null' })).status, 403)
  assert.equal(
    (await send('POST', { ...good, 'Content-Type': 'application/x-www-form-urlencoded' })).status,
    403,
  )
})

// Security regression cases from the round-2 probe (AGENT_NOTES issue 73, plan task S23).
test('writes from a sandboxed page (Origin: null) are refused', async (t) => {
  const base = await listen(t, app)
  const response = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CNP-Request': '1', Origin: 'null' },
    body: '{}',
  })
  assert.equal(response.status, 403)
})

test('CORS never echoes another site, and TRACE is not served', async (t) => {
  const base = await listen(t, app)
  const preflight = await fetch(`${base}/api/auth/login`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://evil.example',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,x-cnp-request',
    },
  })
  const allowed = preflight.headers.get('access-control-allow-origin')
  assert.notEqual(allowed, 'https://evil.example')
  assert.notEqual(allowed, '*')
  // fetch() refuses to send TRACE, so use the http module directly.
  const { request } = require('node:http')
  const status = await new Promise((resolve, reject) => {
    const req = request(`${base}/api/status`, { method: 'TRACE' }, (res) => {
      res.resume()
      resolve(res.statusCode)
    })
    req.on('error', reject)
    req.end()
  })
  assert.ok([404, 405].includes(status), `TRACE answered ${status}`)
})

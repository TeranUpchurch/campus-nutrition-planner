import assert from 'node:assert/strict'
import test from 'node:test'
import api from './api.js'
import { API_MESSAGES } from './apiErrors.js'

const json = (body, status = 200, type = 'application/json') =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'content-type': type },
  })

function withFetch(impl, run) {
  const original = globalThis.fetch
  const calls = []
  globalThis.fetch = (url, init) => {
    calls.push({ url, init })
    return impl(url, init)
  }
  return Promise.resolve(run(calls)).finally(() => {
    globalThis.fetch = original
  })
}

test('requests go to /api with the CSRF header, cookies, JSON body and query params', () =>
  withFetch(
    async () => json({ ok: true }),
    async (calls) => {
      const reply = await api.get('/dining/pacific', { params: { date: '2026-12-08', x: null } })
      assert.deepEqual(reply.data, { ok: true })
      assert.equal(reply.status, 200)
      assert.equal(calls[0].url, '/api/dining/pacific?date=2026-12-08')
      assert.equal(calls[0].init.method, 'GET')
      assert.equal(calls[0].init.credentials, 'include')
      assert.equal(calls[0].init.headers['X-CNP-Request'], '1')
      assert.equal(calls[0].init.body, undefined)
      await api.post('/auth/login', { email: 'a@b.c' })
      assert.equal(calls[1].init.method, 'POST')
      assert.equal(calls[1].init.body, '{"email":"a@b.c"}')
    },
  ))

test('errors keep the app shape: server text for 4xx, generic for 500, kinds for 429 and HTML', () =>
  withFetch(
    async (url) => {
      if (url.endsWith('/bad')) return json({ message: 'Choose a school.' }, 400)
      if (url.endsWith('/boom')) return json({ message: 'stack trace here' }, 500)
      if (url.endsWith('/slow')) return json({ message: 'Wait.' }, 429)
      if (url.endsWith('/html')) return json('<html>waking up</html>', 200, 'text/html')
      return new Response(null, { status: 204 })
    },
    async () => {
      await assert.rejects(api.get('/bad'), {
        status: 400,
        kind: 'client',
        message: 'Choose a school.',
      })
      await assert.rejects(api.get('/boom'), {
        status: 500,
        kind: 'server',
        message: API_MESSAGES.server,
      })
      await assert.rejects(api.get('/slow'), { status: 429, kind: 'rate-limited' })
      await assert.rejects(api.get('/html'), { kind: 'invalid' })
      assert.equal((await api.post('/auth/logout', {})).data, '')
    },
  ))

test('offline, timeout and cancel are told apart', () =>
  withFetch(
    (url, init) =>
      url.endsWith('/offline')
        ? Promise.reject(new TypeError('Failed to fetch'))
        : new Promise((resolve, reject) =>
            init.signal.addEventListener('abort', () => reject(new DOMException('', 'AbortError'))),
          ),
    async () => {
      await assert.rejects(api.get('/offline'), { kind: 'offline', status: 0 })
      await assert.rejects(api.get('/hang', { timeout: 20 }), { kind: 'timeout' })
      const controller = new AbortController()
      const pending = api.get('/hang', { signal: controller.signal })
      controller.abort()
      await assert.rejects(pending, { kind: 'canceled' })
      await assert.rejects(api.get('/hang', { signal: AbortSignal.abort() }), { kind: 'canceled' })
    },
  ))

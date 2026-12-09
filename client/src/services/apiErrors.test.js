import assert from 'node:assert/strict'
import test from 'node:test'
import { API_MESSAGES, assertJsonResponse, toApiError } from './apiErrors.js'

const httpError = (status, data) => ({ response: { status, data } })

test('network failures and timeouts get plain-language messages, not developer text', () => {
  const offline = toApiError({ code: 'ERR_NETWORK', message: 'Network Error' })
  assert.deepEqual(offline, {
    message: API_MESSAGES.offline,
    status: 0,
    kind: 'offline',
    data: null,
  })
  assert.doesNotMatch(offline.message, /port|API/)
  assert.equal(toApiError({ code: 'ECONNABORTED' }).kind, 'timeout')
  assert.equal(toApiError({ code: 'ERR_CANCELED' }).kind, 'canceled')
})

test('short JSON server messages are shown; HTML and long text are not', () => {
  assert.equal(
    toApiError(httpError(400, { message: 'Choose a valid menu date.' })).message,
    'Choose a valid menu date.',
  )
  const html = toApiError(httpError(502, '<html><body>Bad gateway</body></html>'))
  assert.equal(html.message, API_MESSAGES.server)
  assert.equal(html.data, null)
  assert.equal(
    toApiError(httpError(500, { message: 'x'.repeat(301) })).message,
    API_MESSAGES.server,
  )
  assert.equal(
    toApiError(httpError(500, { message: { nested: true } })).message,
    API_MESSAGES.server,
  )
})

test('text from an unexpected 500 is never shown; deliberate 5xx replies are', () => {
  assert.equal(toApiError(httpError(500, { message: 'boom' })).message, API_MESSAGES.server)
  assert.equal(
    toApiError(httpError(504, { message: 'The dining menu is taking too long to load.' })).message,
    'The dining menu is taking too long to load.',
  )
})

test('status codes map to kinds that screens can act on', () => {
  assert.equal(toApiError(httpError(429, {})).kind, 'rate-limited')
  assert.equal(toApiError(httpError(429, {})).message, API_MESSAGES['rate-limited'])
  assert.equal(toApiError(httpError(503, {})).kind, 'server')
  assert.equal(toApiError(httpError(401, { message: 'Please sign in.' })).kind, 'client')
  assert.equal(toApiError(httpError(401, { message: 'Please sign in.' })).status, 401)
})

test('an already converted error is passed through unchanged', () => {
  const converted = { message: 'm', status: 502, kind: 'invalid', data: null }
  assert.equal(toApiError(converted), converted)
})

test('successful replies must be JSON or empty', () => {
  const json = {
    status: 200,
    data: { ok: true },
    headers: { 'content-type': 'application/json; charset=utf-8' },
  }
  assert.equal(assertJsonResponse(json), json)
  assert.ok(assertJsonResponse({ status: 204, data: '', headers: {} }))
  // AxiosHeaders exposes get(); plain objects use the lower-case key.
  assert.ok(
    assertJsonResponse({ status: 200, data: {}, headers: { get: () => 'application/json' } }),
  )
  assert.throws(
    () =>
      assertJsonResponse({
        status: 200,
        data: '<!doctype html><title>Waking up</title>',
        headers: { 'content-type': 'text/html' },
      }),
    (error) => error.kind === 'invalid' && error.status === 502,
  )
})

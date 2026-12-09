const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const env = require('../src/config/env')
const ApiError = require('../src/utils/ApiError')
const notFound = require('../src/middleware/notFound')
const errorHandler = require('../src/middleware/errorHandler')
const { describeError } = require('../src/middleware/errorHandler')
const { listen, quietErrors } = require('./helpers')

function appWith(routes) {
  const app = express()
  app.use(express.json({ limit: '1kb' }))
  routes(app)
  app.use(notFound)
  app.use(errorHandler)
  return app
}

test('unexpected errors return fixed text, never the internal message (production)', async (t) => {
  const previous = env.NODE_ENV
  env.NODE_ENV = 'production'
  t.after(() => {
    env.NODE_ENV = previous
  })
  const base = await listen(
    t,
    appWith((app) => {
      app.get('/boom', () => {
        throw new Error('connect ECONNREFUSED mongodb://admin:secret@10.0.0.5')
      })
    }),
  )
  const response = await quietErrors(() => fetch(`${base}/boom`))
  const body = await response.json()
  assert.equal(response.status, 500)
  assert.equal(body.message, 'Something went wrong on our side. Please try again.')
  assert.equal(JSON.stringify(body).includes('secret'), false)
  assert.equal('stack' in body, false)
})

test('ApiError messages written for users are kept, including 5xx dining messages', async (t) => {
  const base = await listen(
    t,
    appWith((app) => {
      app.get('/missing', () => {
        throw new ApiError(404, 'This school is not available yet.')
      })
      app.get('/upstream', () => {
        throw new ApiError(502, 'Pacific dining information could not be loaded.')
      })
    }),
  )
  const missing = await fetch(`${base}/missing`)
  assert.equal(missing.status, 404)
  assert.equal((await missing.json()).message, 'This school is not available yet.')
  const upstream = await quietErrors(() => fetch(`${base}/upstream`))
  assert.equal(upstream.status, 502)
  assert.equal((await upstream.json()).message, 'Pacific dining information could not be loaded.')
})

test('unknown routes do not echo the requested path', async (t) => {
  const base = await listen(
    t,
    appWith(() => {}),
  )
  const response = await fetch(`${base}/api/%3Cscript%3Ealert(1)%3C%2Fscript%3E`)
  const body = await response.json()
  assert.equal(response.status, 404)
  assert.equal(body.message, 'This API route does not exist.')
  assert.equal(JSON.stringify(body).toLowerCase().includes('script'), false)
})

test('malformed and oversized JSON bodies get clear messages without reflecting input', async (t) => {
  const base = await listen(
    t,
    appWith((app) => {
      app.post('/echo', (req, res) => res.json({ ok: true }))
    }),
  )
  const malformed = await fetch(`${base}/echo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"secret-token-123": ',
  })
  assert.equal(malformed.status, 400)
  const malformedBody = await malformed.json()
  assert.equal(malformedBody.message, 'The request body is not valid JSON.')
  assert.equal(JSON.stringify(malformedBody).includes('secret-token-123'), false)

  const large = await fetch(`${base}/echo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'x'.repeat(5000) }),
  })
  assert.equal(large.status, 413)
  assert.equal((await large.json()).message, 'The request is too large.')
})

test('Mongoose-style errors are mapped without echoing values', () => {
  const cast = Object.assign(new Error('Cast to ObjectId failed for value "<b>evil</b>"'), {
    name: 'CastError',
    path: '_id',
    value: '<b>evil</b>',
  })
  assert.deepEqual(describeError(cast), { statusCode: 400, message: 'Invalid _id.' })

  const duplicate = Object.assign(new Error('E11000 dup key'), {
    code: 11000,
    keyValue: { email: 'person@example.com' },
  })
  const described = describeError(duplicate)
  assert.equal(described.statusCode, 409)
  assert.equal(described.message.includes('person@example.com'), false)

  const validation = Object.assign(new Error('x'), {
    name: 'ValidationError',
    errors: { name: { message: 'Name is required.' } },
  })
  assert.deepEqual(describeError(validation), { statusCode: 400, message: 'Name is required.' })
})

test('out-of-range status codes are treated as 500', () => {
  assert.equal(describeError(Object.assign(new Error('x'), { statusCode: 200 })).statusCode, 500)
  assert.equal(describeError(Object.assign(new Error('x'), { statusCode: 'abc' })).statusCode, 500)
})

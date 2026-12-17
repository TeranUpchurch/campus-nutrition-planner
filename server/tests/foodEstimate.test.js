const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const { listen } = require('./helpers')
const { createFoodEstimator } = require('../src/services/claudeFoodEstimator')
const { createFoodEstimateRouter } = require('../src/routes/foodEstimateRoutes')

const reply = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const message = (foods, stop = 'end_turn') => ({
  type: 'message',
  stop_reason: stop,
  content: [{ type: 'text', text: JSON.stringify({ foods }) }],
})
const sandwich = {
  name: 'Turkey sandwich',
  serving: '1 sandwich',
  calories: 350,
  protein: 24,
  carbs: 34,
  fat: 12,
}

function fakeClaude(answer) {
  const calls = []
  return {
    calls,
    fetchImpl: async (url, options) => {
      calls.push({ url, options, body: JSON.parse(options.body) })
      return answer()
    },
  }
}
const signedIn = (req, res, next) => {
  req.user = { id: 'user-1', email: 'student@example.edu', name: 'Sam' }
  next()
}
const signedOut = (req, res) => res.status(401).json({ message: 'Please sign in to continue.' })

async function start(
  t,
  { answer = () => reply(200, message([sandwich])), authorize = signedIn, ...options } = {},
) {
  const claude = fakeClaude(answer)
  const estimator = createFoodEstimator({
    apiKey: 'test-key',
    model: 'claude-haiku-5-5',
    baseUrl: 'https://ai.test',
    fetchImpl: claude.fetchImpl,
    dailyLimit: 100,
    timeoutMs: 2000,
    ...options,
  })
  const app = express()
  app.use('/api/food-estimate', createFoodEstimateRouter({ estimator, authorize }))
  const warn = console.warn
  console.warn = () => {}
  t.after(() => {
    console.warn = warn
  })
  return { base: await listen(t, app), claude }
}
const post = (base, body, headers = {}) =>
  fetch(`${base}/api/food-estimate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CNP-Request': '1', ...headers },
    body: JSON.stringify(body),
  })

test('a description becomes checked foods; only the text is sent, to the log model', async (t) => {
  const { base, claude } = await start(t)
  const response = await post(base, { text: '  a turkey sandwich  ' })
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), {
    foods: [
      {
        name: 'Turkey sandwich',
        serving: '1 sandwich',
        nutrients: { calories: 350, protein: 24, carbs: 34, fat: 12 },
      },
    ],
  })
  const [call] = claude.calls
  assert.equal(call.url, 'https://ai.test/v1/messages')
  assert.equal(call.options.redirect, 'error')
  assert.equal(call.body.model, 'claude-haiku-5-5')
  assert.equal(call.body.output_config.format.type, 'json_schema')
  assert.ok(!('temperature' in call.body))
  const sent = JSON.stringify(call.body)
  assert.match(sent, /Foods eaten: a turkey sandwich"/)
  for (const personal of ['user-1', 'student@example.edu', 'Sam'])
    assert.doesNotMatch(sent, new RegExp(personal))
})

test('replies are cleaned: bad or implausible foods dropped, at most 8, text trimmed', async (t) => {
  const foods = [
    { ...sandwich, name: '  Apple\u0007  pie ', serving: '' },
    { ...sandwich, calories: 99999 },
    { ...sandwich, protein: -1 },
    { ...sandwich, name: '' },
    ...Array.from({ length: 10 }, (_, index) => ({ ...sandwich, name: `Food ${index}` })),
  ]
  const { base } = await start(t, { answer: () => reply(200, message(foods)) })
  const body = await (await post(base, { text: 'lots' })).json()
  assert.equal(body.foods.length, 8)
  assert.deepEqual(body.foods[0], {
    name: 'Apple pie',
    serving: '1 serving',
    nutrients: { calories: 350, protein: 24, carbs: 34, fat: 12 },
  })
})

test('signed-out, untrusted, empty or long requests never reach the AI', async (t) => {
  const { base, claude } = await start(t, { authorize: signedOut })
  assert.equal((await post(base, { text: 'toast' })).status, 401)
  const trusted = await start(t)
  assert.equal((await post(trusted.base, { text: 'toast' }, { 'X-CNP-Request': '0' })).status, 403)
  assert.equal((await post(trusted.base, { text: '   ' })).status, 400)
  assert.equal((await post(trusted.base, { text: 'x'.repeat(301) })).status, 400)
  assert.equal((await post(trusted.base, { text: 5 })).status, 400)
  assert.equal(claude.calls.length + trusted.claude.calls.length, 0)
})

test('provider errors, refusals and cut-off replies give a generic answer', async (t) => {
  for (const answer of [
    () => reply(500, { error: { message: 'Foods eaten: secret' } }),
    () => reply(200, message([sandwich], 'refusal')),
    () => reply(200, message([sandwich], 'max_tokens')),
    () => reply(200, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'not json' }] }),
  ]) {
    const { base } = await start(t, { answer })
    const response = await post(base, { text: 'secret' })
    assert.equal(response.status, 503)
    assert.doesNotMatch(await response.text(), /secret/)
  }
})

test('the daily cap and the per-account hourly limit apply; 0 turns it off', async (t) => {
  const { base } = await start(t, { dailyLimit: 2 })
  assert.equal((await post(base, { text: 'a' })).status, 200)
  assert.equal((await post(base, { text: 'b' })).status, 200)
  assert.equal((await post(base, { text: 'c' })).status, 429)

  const off = await start(t, { dailyLimit: 0 })
  assert.deepEqual(await (await fetch(`${off.base}/api/food-estimate`)).json(), { enabled: false })
  assert.equal((await post(off.base, { text: 'a' })).status, 503)

  const hourly = await start(t)
  const statuses = []
  for (let index = 0; index < 11; index += 1)
    statuses.push((await post(hourly.base, { text: 'a' })).status)
  assert.deepEqual(statuses.slice(-2), [200, 429])
})

test('an unexpected failure is logged with the request id and error name, never its message', async (t) => {
  const failing = (req, res, next) => {
    req.id = 'req-estimate-1'
    next(Object.assign(new RangeError('private detail alex@example.com'), { code: 'E_TEST' }))
  }
  const { base } = await start(t, { authorize: failing })
  const logged = []
  t.mock.method(console, 'error', (line) => logged.push(line))
  const response = await post(base, { text: 'a turkey sandwich' })
  assert.equal(response.status, 500)
  assert.equal(logged.length, 1)
  const entry = JSON.parse(logged[0])
  assert.equal(entry.event, 'unhandled-error')
  assert.equal(entry.requestId, 'req-estimate-1')
  assert.equal(entry.name, 'RangeError')
  assert.equal(entry.code, 'E_TEST')
  assert.ok(Array.isArray(entry.stack) && entry.stack.length > 0)
  assert.ok(!logged[0].includes('alex@example.com'))
  assert.ok(!logged[0].includes('turkey'))
})

test('an unsupported charset gets a 415 and an unavailable account store a 503', async (t) => {
  const { base } = await start(t)
  const latin1 = await post(
    base,
    { text: 'a turkey sandwich' },
    { 'Content-Type': 'application/json; charset=latin1' },
  )
  assert.equal(latin1.status, 415)
  assert.equal((await latin1.json()).message, 'Unsupported content type.')
  const storeDown = (req, res, next) =>
    next(Object.assign(new Error('Accounts are temporarily unavailable.'), { statusCode: 503 }))
  const { base: downBase } = await start(t, { authorize: storeDown })
  const down = await post(downBase, { text: 'a turkey sandwich' })
  assert.equal(down.status, 503)
  assert.equal((await down.json()).message, 'AI estimates are not available right now.')
})

test('a reply that is not JSON is logged by error name, never quoting the reply', async (t) => {
  const { base } = await start(t, {
    answer: () =>
      reply(200, {
        type: 'message',
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: 'Sure! Grilled chicken from the private reply' }],
      }),
  })
  const logged = []
  t.mock.method(console, 'warn', (...args) => logged.push(args.join(' ')))
  const response = await post(base, { text: 'a turkey sandwich' })
  assert.equal(response.status, 503)
  assert.equal(logged.length, 1)
  assert.match(logged[0], /SyntaxError/)
  assert.ok(!/Sure|chicken|private reply/i.test(logged[0]))
})

test('the estimator’s own reason codes are still logged as they are', async (t) => {
  const { base } = await start(t, { answer: () => reply(500, { error: 'provider detail' }) })
  const logged = []
  t.mock.method(console, 'warn', (...args) => logged.push(args.join(' ')))
  assert.equal((await post(base, { text: 'a turkey sandwich' })).status, 503)
  assert.deepEqual(logged, ['Food estimate failed: AI_UNAVAILABLE'])
})

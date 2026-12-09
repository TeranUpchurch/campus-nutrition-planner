const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const { createClaudePlanner } = require('../src/services/claudePlanner')
const { createPlanningService } = require('../src/services/planningService')
const { createPlanningRouter } = require('../src/routes/planningRoutes')

// Importing fixtures separately avoids registering another suite here.
const profile = {
  age: 21,
  sex: 'female',
  heightCm: 165,
  weightKg: 65,
  activityLevel: 'moderate',
  goal: 'maintain',
  dietPreference: 'omnivore',
  restrictions: [],
  focus: 'balanced',
}
const now = () => new Date('2026-11-02T14:00:00Z')
const raw = () => ({ schoolId: 'pacific', date: '2026-11-02', profile, events: [], logs: [] })
const menu = () => ({
  school: { id: 'pacific', name: 'Pacific' },
  cafe: {
    name: 'Marketplace',
    sourceUrl: 'https://pacific.cafebonappetit.com/cafe/the-marketplace/',
  },
  sourceUrl: 'https://pacific.cafebonappetit.com/cafe/the-marketplace/2026-11-02/',
  fetchedAt: now().toISOString(),
  stale: false,
  date: '2026-11-02',
  timezone: 'America/Los_Angeles',
  hours: { daily: [] },
  meals: [
    {
      id: 'b',
      name: 'Breakfast',
      hours: '7:00 am - 10:00 am',
      stations: [
        {
          id: 's',
          name: 'Oats',
          items: [
            {
              id: 'oats',
              name: 'Oatmeal',
              ingredients: '',
              description: '',
              labels: ['Vegan'],
              nutrition: [
                { id: 'calories', label: 'Calories', value: '250', unit: 'kcal' },
                { id: 'proteinContent', label: 'Protein', value: '10', unit: 'g' },
              ],
            },
          ],
        },
      ],
    },
  ],
})
const choose = (input) => ({
  selections: input.meals.map((meal) => ({
    periodId: meal.periodId,
    optionId: meal.options[0].optionId,
    reason: 'A published breakfast option.',
  })),
})

test('missing key and provider failure use a usable, clearly labeled fallback', async () => {
  const disabled = createClaudePlanner({ apiKey: '' })
  const service = createPlanningService({ loadMenu: async () => menu(), ai: disabled, now })
  const plan = await service.generate(raw(), { allowAI: true })
  assert.equal(plan.mode, 'rules')
  assert.equal(plan.meals.length, 1)
  assert.match(plan.notice, /not configured/)
  const failing = createPlanningService({
    loadMenu: async () => menu(),
    ai: {
      enabled: true,
      select: async () => {
        throw new Error('private provider detail')
      },
    },
    now,
  })
  const fallback = await failing.generate(raw(), { allowAI: true })
  assert.equal(fallback.mode, 'rules')
  assert.ok(!JSON.stringify(fallback).includes('private provider detail'))
})

test('valid AI choices succeed, invalid choices fall back, and unauthenticated requests never call AI', async () => {
  let calls = 0
  const ai = {
    enabled: true,
    select: async (input) => {
      calls++
      return choose(input)
    },
  }
  const service = createPlanningService({ loadMenu: async () => menu(), ai, now })
  assert.equal((await service.generate(raw())).mode, 'rules')
  assert.equal(calls, 0)
  assert.equal((await service.generate(raw(), { allowAI: true })).mode, 'claude')
  assert.equal(calls, 1)
  ai.select = async () => ({
    selections: [{ periodId: 'b', optionId: 'fiction', reason: 'Invalid' }],
  })
  assert.equal((await service.generate(raw(), { allowAI: true })).mode, 'rules')
})

test('Claude adapter uses a fixed URL, server-only authentication, bounded JSON, and process request limits', async () => {
  let captured
  const ai = createClaudePlanner({
    apiKey: 'test-only-placeholder',
    model: 'test-model',
    dailyLimit: 1,
    now,
    fetchImpl: async (url, request) => {
      captured = { url, request }
      return new Response(
        JSON.stringify({
          stop_reason: 'end_turn',
          content: [{ type: 'text', text: JSON.stringify({ selections: [] }) }],
        }),
      )
    },
  })
  assert.deepEqual(await ai.select({ meals: [] }), { selections: [] })
  assert.equal(captured.url, 'https://api.anthropic.com/v1/messages')
  assert.equal(captured.request.headers.Authorization, 'Bearer test-only-placeholder')
  assert.equal(captured.request.redirect, 'error')
  const body = JSON.parse(captured.request.body)
  assert.equal(body.output_config.format.type, 'json_schema')
  assert.equal(body.max_tokens, 1400)
  assert.ok(!captured.request.body.includes('test-only-placeholder'))
  await assert.rejects(ai.select({ meals: [] }), /AI_LIMIT/)
})

test('adapter rejects refusals, truncation, HTTP errors, oversized output and timeouts without exposing provider text', async () => {
  for (const response of [
    () => new Response(JSON.stringify({ stop_reason: 'refusal', content: [] })),
    () => new Response(JSON.stringify({ stop_reason: 'max_tokens', content: [] })),
    () => new Response('private server response', { status: 500 }),
    () => new Response('x'.repeat(65537)),
  ]) {
    const ai = createClaudePlanner({
      apiKey: 'test-only-placeholder',
      dailyLimit: 10,
      fetchImpl: response,
      now,
    })
    await assert.rejects(
      ai.select({ meals: [] }),
      (error) => !error.message.includes('private server response'),
    )
  }
  const ai = createClaudePlanner({
    apiKey: 'test-only-placeholder',
    dailyLimit: 10,
    timeoutMs: 10,
    now,
    fetchImpl: (url, request) =>
      new Promise((resolve, reject) => {
        request.signal.addEventListener('abort', () => reject(request.signal.reason), {
          once: true,
        })
        void url
        void resolve
      }),
  })
  await assert.rejects(ai.select({ meals: [] }))
})

async function appFor(t, options = {}) {
  const app = express()
  app.use('/api/plans', createPlanningRouter(options))
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  return 'http://127.0.0.1:' + server.address().port + '/api/plans/generate'
}
const post = (url, body, extra = {}) =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CNP-Request': '1', ...extra },
    body: JSON.stringify(body),
  })

test('HTTP route protects paid calls, rejects cross-origin and invalid requests, and returns no secret details', async (t) => {
  let generated = 0
  const service = {
    aiEnabled: true,
    generate: async (body, { allowAI }) => {
      generated++
      return { mode: allowAI ? 'claude' : 'rules' }
    },
  }
  const url = await appFor(t, {
    service,
    authorize: (req, res) => res.status(401).json({ message: 'Please sign in.' }),
  })
  const guest = await post(url, { useAI: false })
  assert.equal(guest.status, 200)
  assert.equal(guest.headers.get('cache-control'), 'no-store')
  assert.equal((await guest.json()).plan.mode, 'rules')
  assert.equal((await post(url, { useAI: true })).status, 401)
  assert.equal(generated, 1)
  assert.equal((await post(url, {}, { Origin: 'https://another.example' })).status, 403)
  assert.equal((await post(url, { useAI: 'true' })).status, 400)
  assert.equal((await post(url, { padding: 'x'.repeat(100000) })).status, 413)
  const malformed = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CNP-Request': '1' },
    body: '{',
  })
  assert.equal(malformed.status, 400)
  const secretUrl = await appFor(t, {
    service: {
      aiEnabled: false,
      generate: async () => {
        throw new Error('test-only-private-error')
      },
    },
  })
  const error = await post(secretUrl, {})
  assert.equal(error.status, 500)
  assert.ok(!JSON.stringify(await error.json()).includes('test-only-private-error'))
})

test('HTTP route authorizes signed-in AI requests and enforces rate limits', async (t) => {
  const url = await appFor(t, {
    service: { aiEnabled: true, generate: async (body, options) => ({ allowAI: options.allowAI }) },
    authorize: (req, res, next) => {
      req.user = { id: 'test-user' }
      next()
    },
    limit: 1,
  })
  const response = await post(url, { useAI: true })
  assert.equal((await response.json()).plan.allowAI, true)
  assert.equal((await post(url, { useAI: false })).status, 429)
})

test('generation still returns AI selections and projected food when the schedule blocks all service hours', async () => {
  let input
  const service = createPlanningService({
    loadMenu: async () => menu(),
    ai: {
      enabled: true,
      select: async (context) => {
        input = context
        return choose(context)
      },
    },
    now,
  })
  const plan = await service.generate(
    {
      ...raw(),
      events: [{ days: [1], startTime: '00:00', endTime: '23:59' }],
    },
    { allowAI: true },
  )
  assert.equal(plan.mode, 'claude')
  assert.equal(plan.meals.length, 1)
  assert.equal(plan.meals[0].timingConflict, true)
  assert.equal(input.meals[0].time, null)
  assert.ok(plan.projected.count > 0)
  assert.match(plan.warnings.join(' '), /no eating window/)
})

test('future-day generation fetches the exact requested menu and includes breakfast regardless of current time', async () => {
  const requested = []
  const service = createPlanningService({
    loadMenu: async (school, date) => {
      requested.push([school, date])
      return { ...menu(), date }
    },
    ai: { enabled: false },
    now: () => new Date('2026-11-03T05:00:00Z'),
  })
  const plan = await service.generate({ ...raw(), date: '2026-11-03' })
  assert.deepEqual(requested, [['pacific', '2026-11-03']])
  assert.equal(plan.date, '2026-11-03')
  assert.equal(plan.meals[0].time, '07:00')
  assert.equal(plan.meals[0].foods[0].food.dining.menuDate, '2026-11-03')
  await assert.rejects(service.generate({ ...raw(), date: '2026-11-01' }), { statusCode: 400 })
})

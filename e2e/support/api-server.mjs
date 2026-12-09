// Starts the API for the end-to-end tests with two free local stand-ins, so the
// tests can sign up, sign in and get AI-assisted plans without a real database,
// a real AI key or any paid service (AGENT_NOTES issue 99):
//
// - a throwaway MongoDB (mongodb-memory-server). It downloads MongoDB's own
//   server program once, into .cache/mongodb-binaries (git-ignored), starts an
//   empty database for this run in .cache/mongodb-e2e/<pid>, and deletes it
//   when the run ends. Windows ends this process without a signal when the
//   tests finish, so each start also deletes databases left by runs that are
//   no longer running.
// - a stand-in for the Anthropic Messages API on a local port. It answers like
//   the real API, picking the last option for every meal, and refuses requests
//   the real API would refuse. NODE_ENV is not production, so the server honours
//   AI_BASE_URL (server/src/config/env.js); in production it cannot.
// - no outside websites: school menu pages come from the synthetic test menu
//   (schoolSites.mjs), so plans are the same every day and no school is contacted.
//
// Used by playwright.config.js. Run by hand: node e2e/support/api-server.mjs
import { createServer } from 'node:http'
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { offlineFetch } from './schoolSites.mjs'

const AI_STAND_IN_KEY = 'e2e-stand-in-key'

process.env.MONGOMS_DOWNLOAD_DIR ||= fileURLToPath(
  new URL('../../.cache/mongodb-binaries', import.meta.url),
)
mkdirSync(process.env.MONGOMS_DOWNLOAD_DIR, { recursive: true })

// One database folder per run, named after the process that owns it.
const DATABASES_DIR = fileURLToPath(new URL('../../.cache/mongodb-e2e', import.meta.url))

function isRunning(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

function removeDatabase(path) {
  try {
    rmSync(path, { recursive: true, force: true, maxRetries: 3 })
  } catch {
    // Still held by a MongoDB that is shutting down; the next run removes it.
  }
}

/** Deletes databases whose run ended without cleaning up. */
function removeStaleDatabases() {
  mkdirSync(DATABASES_DIR, { recursive: true })
  for (const name of readdirSync(DATABASES_DIR)) {
    const pid = Number(name)
    if (Number.isInteger(pid) && pid > 0 && isRunning(pid)) continue
    removeDatabase(join(DATABASES_DIR, name))
  }
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = ''
    request.setEncoding('utf8')
    request.on('data', (chunk) => (body += chunk))
    request.on('end', () => {
      try {
        resolve(JSON.parse(body))
      } catch (error) {
        reject(error)
      }
    })
  })
}

function reply(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(body))
}

/** The parts of the Messages API the planner uses, with the same refusals. */
async function answerMessages(request, response) {
  if (request.method !== 'POST' || request.url !== '/v1/messages')
    return reply(response, 404, { type: 'error', error: { type: 'not_found_error' } })
  if (request.headers['x-api-key'] !== AI_STAND_IN_KEY)
    return reply(response, 401, { type: 'error', error: { type: 'authentication_error' } })
  const body = await readJson(request)
  // Sampling parameters are rejected on this API version; the planner must not send them.
  if (!request.headers['anthropic-version'] || 'temperature' in body || 'top_p' in body)
    return reply(response, 400, { type: 'error', error: { type: 'invalid_request_error' } })
  // AI food logging (plan task M14): known foods from the description, or none.
  if (body.output_config?.format?.schema?.properties?.foods) {
    const text = String(body.messages[0].content).toLowerCase()
    const foods = [
      {
        word: 'sandwich',
        name: 'Turkey sandwich',
        serving: '1 sandwich',
        calories: 350,
        protein: 24,
        carbs: 34,
        fat: 12,
      },
      {
        word: 'apple',
        name: 'Apple, medium',
        serving: '1 apple',
        calories: 95,
        protein: 0.5,
        carbs: 25,
        fat: 0.3,
      },
    ]
      .filter((food) => text.includes(food.word))
      .map(({ word, ...food }) => food) // eslint-disable-line no-unused-vars
    return reply(response, 200, {
      type: 'message',
      role: 'assistant',
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: JSON.stringify({ foods }) }],
    })
  }
  const context = JSON.parse(body.messages[0].content)
  const selections = context.meals.map((meal) => ({
    periodId: meal.periodId,
    optionId: meal.options.at(-1).optionId,
    reason: `Test stand-in picked this option for ${meal.name.toLowerCase()}.`,
  }))
  return reply(response, 200, {
    type: 'message',
    role: 'assistant',
    stop_reason: 'end_turn',
    content: [{ type: 'text', text: JSON.stringify({ selections }) }],
  })
}

async function main() {
  removeStaleDatabases()
  const dbPath = join(DATABASES_DIR, String(process.pid))
  mkdirSync(dbPath, { recursive: true })
  const mongo = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1', dbPath } })
  const ai = createServer((request, response) =>
    answerMessages(request, response).catch(() => reply(response, 400, { type: 'error' })),
  )
  await new Promise((resolve) => ai.listen(0, '127.0.0.1', resolve))

  process.env.MONGO_URI = mongo.getUri('campus-nutrition-e2e')
  process.env.ANTHROPIC_API_KEY = AI_STAND_IN_KEY
  process.env.AI_BASE_URL = `http://127.0.0.1:${ai.address().port}`
  console.log(`e2e: throwaway MongoDB at ${process.env.MONGO_URI}`)
  console.log(`e2e: AI stand-in at ${process.env.AI_BASE_URL}`)

  let stopping = false
  const stop = async () => {
    if (stopping) return
    stopping = true
    ai.close()
    await mongo.stop({ doCleanup: true, force: true }).catch(() => {})
    removeDatabase(dbPath)
    process.exit(0)
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
  globalThis.fetch = offlineFetch(globalThis.fetch.bind(globalThis))
  // The server reads its settings when it loads, so load it last.
  await import('../../server/src/server.js')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()

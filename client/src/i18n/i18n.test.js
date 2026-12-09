import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { DISPLAY_LOCALE } from '../../../shared/locale.js'
import { MESSAGES, t } from './index.js'

const SRC = fileURLToPath(new URL('..', import.meta.url))

function sourceFiles(dir = SRC) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.jsx?$/.test(entry.name) && !entry.name.endsWith('.test.js') ? [path] : []
  })
}

// Every t('key') call in the client, with the file it is in.
const calls = sourceFiles().flatMap((path) =>
  [...readFileSync(path, 'utf8').matchAll(/\bt\(\s*'([^']+)'/g)].map((match) => ({
    key: match[1],
    file: relative(SRC, path),
  })),
)
// Keys chosen with a ternary, e.g. t(editing ? 'logFood.updated' : 'logFood.added').
const choices = sourceFiles().flatMap((path) =>
  [
    ...readFileSync(path, 'utf8').matchAll(/\bt\(\s*[^'()]+\?\s*'([^']+)'\s*:\s*'([^']+)'/g),
  ].flatMap((match) => [match[1], match[2]]),
)

test('t fills in parameters and formats numbers for the display locale', () => {
  assert.equal(t('logFood.removed', { name: 'Oatmeal' }), 'Oatmeal removed.')
  assert.equal(
    t('logFood.added', { name: 'Oatmeal', meal: 'breakfast' }),
    'Oatmeal added to breakfast.',
  )
  assert.equal(t('count.events', { count: 1200 }), '1,200 events')
})

test('t picks the plural form the way the old hand-written text did', () => {
  assert.equal(t('count.events', { count: 0 }), '0 events')
  assert.equal(t('count.events', { count: 1 }), '1 event')
  assert.equal(t('count.events', { count: 2 }), '2 events')
  // Servings can be fractional: 1.5 servings, 0.25 servings.
  assert.equal(t('count.servings', { count: 1 }), '1 serving')
  assert.equal(t('count.servings', { count: 1.5 }), '1.5 servings')
  assert.equal(t('count.servings', { count: 0.25 }), '0.25 servings')
  assert.equal(t('profile.fixFields', { count: 1 }), 'Fix 1 field, then save again.')
  assert.equal(t('profile.fixFields', { count: 3 }), 'Fix 3 fields, then save again.')
})

test('a missing key shows the key instead of breaking the page', (t2) => {
  const logged = []
  t2.mock.method(console, 'error', (message) => logged.push(message))
  assert.equal(t('no.such.key'), 'no.such.key')
  assert.deepEqual(logged, ['Missing text: no.such.key'])
})

test('every key the code uses exists', () => {
  assert.ok(calls.length > 20, 'the scan finds the t() calls')
  for (const { key, file } of calls)
    assert.ok(key in MESSAGES, `${file} uses missing text "${key}"`)
  for (const key of choices) assert.ok(key in MESSAGES, `missing text "${key}"`)
})

test('every text in the catalog is used', () => {
  const used = new Set([...calls.map((call) => call.key), ...choices])
  for (const key of Object.keys(MESSAGES)) assert.ok(used.has(key), `"${key}" is never used`)
})

test('plural texts cover every plural form of the display locale', () => {
  const categories = new Intl.PluralRules(DISPLAY_LOCALE).resolvedOptions().pluralCategories
  for (const [key, message] of Object.entries(MESSAGES)) {
    if (typeof message === 'string') continue
    for (const category of categories) assert.ok(message[category], `${key} needs "${category}"`)
    for (const text of Object.values(message)) assert.match(text, /\{count\}/, key)
  }
})

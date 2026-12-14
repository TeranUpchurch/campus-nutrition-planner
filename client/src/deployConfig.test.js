import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const headers = read('../public/_headers')
const redirects = read('../public/_redirects')
const indexHtml = read('../index.html')

test('the CSP allows every inline script in index.html by hash', () => {
  const policy = headers.match(/Content-Security-Policy(?:-Report-Only)?: (.+)/)?.[1]
  assert.ok(policy, 'a CSP header is defined')
  const inline = [...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1])
  assert.ok(inline.length > 0)
  for (const script of inline) {
    const hash = `'sha256-${createHash('sha256').update(script).digest('base64')}'`
    assert.ok(
      policy.includes(hash),
      `Update the script hash in client/public/_headers to ${hash} (the inline script changed).`,
    )
  }
})

test('the CSP is enforced, not only reported (issue 31)', () => {
  // Every browser test runs under this policy (e2e/fixtures.js), and the live site
  // reported no violations on any page before it was enforced.
  assert.match(headers, /^\s+Content-Security-Policy: /m)
  assert.doesNotMatch(headers, /Content-Security-Policy-Report-Only/)
})

test('fonts are self-hosted: no outside stylesheet or font server', () => {
  assert.doesNotMatch(indexHtml, /fontshare/)
  assert.match(headers, /style-src 'self';/)
  assert.match(headers, /font-src 'self';/)
})

test('baseline security headers are set for every path', () => {
  for (const header of [
    'X-Content-Type-Options: nosniff',
    'X-Frame-Options: DENY',
    'Referrer-Policy:',
    'Permissions-Policy:',
    "frame-ancestors 'none'",
  ]) {
    assert.ok(headers.includes(header), header)
  }
})

const rules = redirects
  .split('\n')
  .filter((line) => line.trim() && !line.startsWith('#'))
  .map((line) => line.trim().split(/\s+/))
const fallback = rules.findIndex(([from]) => from === '/*')

test('missing assets and repository-only files get a 404 before the app fallback', () => {
  for (const path of ['/assets/*', '/.env', '/.git/*', '/package.json']) {
    const rule = rules.findIndex(([from]) => from === path)
    assert.ok(rule >= 0 && rules[rule][2] === '404', `${path} answers 404`)
    assert.ok(rule < fallback, `the ${path} rule must come before /*`)
  }
})

test('the 404 rules never cover a page of the app', async () => {
  const { ROUTES } = await import('./utils/navigation.js')
  const notFound = rules.filter(([, , status]) => status === '404').map(([from]) => from)
  for (const route of Object.values(ROUTES)) {
    for (const from of notFound) {
      const pattern = new RegExp(`^${from.replace(/\./g, '\\.').replace(/\*/g, '.*')}$`)
      assert.equal(pattern.test(route), false, `${from} would hide ${route}`)
    }
  }
})

test('the CI Playwright image matches the locked @playwright/test version', () => {
  const workflow = read('../../.github/workflows/ci.yml')
  const lock = JSON.parse(read('../../package-lock.json'))
  const locked = lock.packages['node_modules/@playwright/test'].version
  const image = workflow.match(/mcr\.microsoft\.com\/playwright:v([\d.]+)-/)?.[1]
  assert.ok(image, 'the browsers job runs in the Playwright image')
  assert.equal(
    image,
    locked,
    `Set the image in .github/workflows/ci.yml to playwright:v${locked}-noble and update its digest.`,
  )
})

import { readFileSync } from 'node:fs'
import { test as base, expect } from '@playwright/test'

// The synthetic menu lives in support/ so the test API (support/api-server.mjs)
// can serve the same food to the server's planner.
import { campusToday, testMenu } from './support/testMenu.mjs'

export { campusToday, testMenu }
export { addDays, campusInstant, mondayOnOrAfter, shortDate } from './support/testMenu.mjs'

export const VALID_PROFILE = {
  age: '20',
  sex: 'female',
  heightCm: '165',
  weightKg: '60',
  activityLevel: 'moderate',
  goal: 'maintain',
  dietPreference: 'omnivore',
  focus: 'balanced',
  restrictions: [],
}

/**
 * WebKit reports a request cut off because the page is being left (a sync, an
 * idle prefetch, the new-version check) as an "access control" failure, in the
 * console or as an unhandled rejection. Against this same-origin preview server
 * that can only be a cancel, never a real access-control problem, and the page
 * that would show it is already gone.
 */
const cancelledByWebKit = (text) =>
  /^Fetch API cannot load http:\s?\/\/?127\.0\.0\.1:\d+\/.* due to access control checks\.$/.test(
    text,
  )

// The live site's Content-Security-Policy (client/public/_headers). `vite preview`
// does not read that file, so every test page gets the policy here, enforced: a
// change that the policy would block on the live site fails the tests (issue 31).
// Tests run from the repository root (playwright.config.js).
const CSP = readFileSync('client/public/_headers', 'utf8').match(
  /Content-Security-Policy(?:-Report-Only)?: (.+)/,
)[1]

/**
 * `page` with dining menus mocked and console errors collected. Each test
 * starts with empty storage; `errors` holds console errors and page crashes.
 */
export const test = base.extend({
  // A made-up client address per test. The test API trusts one proxy hop, so
  // rate limits count each test as its own visitor, as production counts each
  // student, instead of one shared 127.0.0.1 (issue 99).
  // Playwright needs the object pattern even when no other fixture is used.
  // eslint-disable-next-line no-empty-pattern
  clientIp: async ({}, use) => {
    const n = Math.floor(Math.random() * 2 ** 24)
    await use(`10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`)
  },
  context: async ({ context, clientIp }, use) => {
    await context.route('**/api/**', (route) =>
      route.fallback({
        headers: { ...route.request().headers(), 'x-forwarded-for': clientIp },
      }),
    )
    await use(context)
  },
  errors: async ({ page }, use) => {
    const errors = []
    page.on('console', (message) => {
      if (message.type() !== 'error') return
      // Firefox reports a font download that a reload cancels as an error
      // (NS_BINDING_ABORTED, 2152398850). Nothing failed for the student.
      if (/downloadable font: download failed.*status=2152398850/.test(message.text())) return
      if (cancelledByWebKit(message.text())) return
      errors.push(message.text())
    })
    page.on('pageerror', (error) => {
      if (!cancelledByWebKit(String(error))) errors.push(String(error))
    })
    await use(errors)
  },
  page: async ({ page }, use) => {
    await page.route(
      (url) => !url.pathname.startsWith('/api/'),
      async (route) => {
        if (route.request().resourceType() !== 'document') return route.fallback()
        const response = await route.fetch()
        await route.fulfill({
          response,
          headers: { ...response.headers(), 'content-security-policy': CSP },
        })
      },
    )
    const blocked = []
    page.on('console', (message) => {
      if (/Content Security Policy/i.test(message.text())) blocked.push(message.text())
    })
    await page.route('**/api/dining/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.pathname.endsWith('/schools')) return route.fallback()
      await route.fulfill({ json: testMenu(url.searchParams.get('date') || undefined) })
    })
    await use(page)
    expect(blocked, 'blocked by the live Content-Security-Policy').toEqual([])
  },
})

export { expect }

/**
 * Waits for running finite animations and transitions (a toast sliding in, a page
 * cross-fade, an entry settling into its list) so an accessibility scan measures
 * final colours, not a frame mid-fade. Endless ones, like loading shimmer, are skipped.
 */
export async function settled(page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => {})),
    ),
  )
}

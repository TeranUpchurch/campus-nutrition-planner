// Plan task Q2 / AGENT_NOTES issue 75: every failure shows a plain-language
// message with a way to retry, and a slow request never waits in silence.
import { test, expect, testMenu, VALID_PROFILE } from './fixtures.js'

const FAILURES = {
  'server error': (route) => route.fulfill({ status: 500, json: { message: 'boom' } }),
  offline: (route) => route.abort('connectionrefused'),
  'rate limited': (route) =>
    route.fulfill({
      status: 429,
      json: { message: 'Too many requests. Please wait a minute and try again.' },
    }),
  'HTML reply': (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><p>Hi</p>' }),
}
// Developer-facing or raw text that must never reach students.
const FORBIDDEN = /port 5000|boom|<p>|undefined|NaN|ECONN|Network Error/

async function expectNoRawText(page) {
  await expect(page.locator('main')).not.toContainText(FORBIDDEN)
}

for (const [name, fail] of Object.entries(FAILURES)) {
  test.describe(name, () => {
    test('Campus Dining shows a message, Try again and the official link', async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
      await page.route(/\/api\/dining\/pacific(\?|$)/, fail)
      await page.goto('/dining')
      const notice = page.getByRole('alert').filter({ hasText: 'Dining information' })
      await expect(notice).toBeVisible()
      await expect(notice.getByRole('button', { name: 'Try again' })).toBeVisible()
      await expect(notice.getByRole('link', { name: /official dining website/ })).toBeVisible()
      await expectNoRawText(page)
    })

    test('Log Food search shows a message and Try again', async ({ page }) => {
      await page.route('**/api/common-foods**', fail)
      await page.goto('/log')
      const notice = page.getByRole('alert').filter({ hasText: 'Common foods' })
      await expect(notice).toBeVisible()
      await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
      await expectNoRawText(page)
    })

    test('Meal Plan shows a message and Try again', async ({ page }) => {
      await page.addInitScript((profile) => {
        localStorage.setItem('cnp.school.v1', 'pacific')
        localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
      }, VALID_PROFILE)
      await page.route('**/api/plans/generate', fail)
      await page.goto('/meal-plan')
      const notice = page.locator('.planner__error')
      await expect(notice).toBeVisible()
      await expect(notice.getByRole('button', { name: 'Try again' })).toBeVisible()
      await expectNoRawText(page)
    })
  })
}

test('the rate-limit message tells students to wait', async ({ page }) => {
  await page.route('**/api/common-foods**', FAILURES['rate limited'])
  await page.goto('/log')
  await expect(page.getByRole('alert').filter({ hasText: /wait/i })).toBeVisible()
})

test.describe('slow requests', () => {
  test('Campus Dining says when the menu is taking longer than usual', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
    await page.route(/\/api\/dining\/pacific(\?|$)/, () => {}) // never answers
    await page.goto('/dining')
    await expect(page.getByRole('status').filter({ hasText: 'Loading the menu' })).toBeVisible()
    await expect(page.getByText(/taking longer than usual/)).toBeVisible({ timeout: 8000 })
  })

  // Plan task U9: placeholders shaped like the content, hidden from screen readers.
  test('menus and plans show placeholder cards until they arrive', async ({ page }) => {
    await page.addInitScript((profile) => {
      localStorage.setItem('cnp.school.v1', 'pacific')
      localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
    }, VALID_PROFILE)
    const diningMenu = /\/api\/dining\/pacific(\?|$)/
    let answerMenu
    await page.route(diningMenu, async (route) => {
      await new Promise((resolve) => (answerMenu = resolve))
      await route.fulfill({ json: testMenu() })
    })
    await page.goto('/dining')
    const menuSkeleton = page.locator('.dining__skeleton')
    await expect(menuSkeleton).toBeVisible()
    await expect(menuSkeleton).toHaveAttribute('aria-hidden', 'true')
    answerMenu()
    await expect(page.getByRole('heading', { name: /^Menu for/ })).toBeVisible()
    await expect(menuSkeleton).toHaveCount(0)
    await page.unroute(diningMenu)

    let answerPlan
    await page.route('**/api/plans/generate', async (route) => {
      await new Promise((resolve) => (answerPlan = resolve))
      await route.fallback()
    })
    await page.goto('/meal-plan')
    const planSkeleton = page.locator('.planner__skeleton')
    await expect(planSkeleton).toBeVisible()
    // The "no plan yet" picture is not shown while a plan is on its way.
    await expect(page.locator('.planner__empty')).toHaveCount(0)
    answerPlan()
    await expect(page.getByText('Menu-based plan')).toBeVisible()
    await expect(planSkeleton).toHaveCount(0)
    await page.unrouteAll({ behavior: 'ignoreErrors' })
  })

  test('Log Food search says when it is taking longer than usual', async ({ page }) => {
    await page.route('**/api/common-foods**', () => {})
    await page.goto('/log')
    await expect(page.getByText(/Loading foods.*taking longer than usual/)).toBeVisible({
      timeout: 8000,
    })
  })

  test('a request that never answers ends in a timeout message with Try again', async ({
    page,
    browserName,
  }) => {
    // Playwright's request interception in WebKit swallows XHR timeouts; against a
    // real hanging server WebKit times out like the other engines (checked by hand).
    test.skip(browserName === 'webkit', 'XHR timeouts do not fire on intercepted requests')
    // Dining requests allow 20 s for a cold start before giving up.
    test.setTimeout(45_000)
    await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
    await page.route(/\/api\/dining\/pacific(\?|$)/, () => {})
    await page.goto('/dining')
    const notice = page.getByRole('alert').filter({ hasText: 'Dining information' })
    await expect(notice).toContainText('taking longer than usual', { timeout: 25_000 })
    await expect(notice.getByRole('button', { name: 'Try again' })).toBeVisible()
  })
})

// What students see when the network, the server or the dining menu fails,
// and the ways forward offered (docs/UX_PLAN.md, phase 2d: U18-U21).
import { test, expect } from './fixtures.js'

test('offline shows one calm notice, and it goes away when back online', async ({
  page,
  context,
}) => {
  await page.goto('/log')
  await expect(page.getByRole('heading', { name: 'What did you eat?' })).toBeVisible()
  await context.setOffline(true)
  await expect(page.getByText('You’re offline. You can keep logging')).toBeVisible()
  // The server notice would say the same thing again.
  await expect(page.getByText('We can’t reach the server')).toHaveCount(0)
  await context.setOffline(false)
  await expect(page.getByText('You’re offline.', { exact: false })).toHaveCount(0)
})

test('an unreachable server is explained without assuming an account', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.abort('connectionrefused'))
  await page.goto('/')
  await expect(
    page.getByText('We can’t reach the server right now', { exact: false }),
  ).toBeVisible()
  await expect(page.getByText('could not check your account', { exact: false })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('when food search fails, "Enter it yourself" opens manual entry', async ({ page }) => {
  await page.route('**/api/common-foods**', (route) => route.abort('connectionrefused'))
  await page.goto('/log')
  await expect(
    page.getByText('Common foods are temporarily unavailable.', { exact: false }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Enter it yourself' }).click()
  await expect(page.getByLabel('Food name')).toBeVisible()
})

test('a failed dining menu offers one Try again, not a second reload', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
  await page.route('**/api/dining/*', (route) =>
    route.fulfill({
      status: 503,
      json: { message: 'The dining menu is taking too long to respond.' },
    }),
  )
  await page.goto('/dining')
  const notice = page.getByRole('alert').filter({ hasText: 'Dining information is unavailable' })
  await expect(notice).toBeVisible()
  await expect(notice.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reload menu' })).toHaveCount(0)
})

test('when the dining menu fails on Log, "Enter it yourself" opens manual entry', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
  await page.route('**/api/dining/*', (route) => route.fulfill({ status: 503, json: {} }))
  await page.goto('/log')
  await page.getByRole('button', { name: 'Dining hall' }).click()
  await page.getByRole('button', { name: 'Enter it yourself' }).click()
  await expect(page.getByLabel('Food name')).toBeVisible()
})

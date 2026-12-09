// Device sync in the app (plan task D3): two browsers signed in to one account,
// against the real API and a throwaway MongoDB with sync turned on.
import { test, expect } from './fixtures.js'

const PASSWORD = 'plum orchard lantern 42'
const uniqueEmail = (label) =>
  `${label}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@example.com`

/** A second device: its own browser storage, cookies and client address. */
async function newDevice(browser, baseURL) {
  const context = await browser.newContext({ baseURL })
  const n = Math.floor(Math.random() * 2 ** 16)
  await context.route('**/api/**', (route) =>
    route.fallback({
      headers: { ...route.request().headers(), 'x-forwarded-for': `10.77.${n >> 8}.${n & 255}` },
    }),
  )
  return { context, page: await context.newPage() }
}

async function signUp(page, email) {
  await page.goto('/signup')
  await page.getByLabel('Your name').fill('Sam Rivera')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByLabel('Confirm password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
}

async function signIn(page, email) {
  await page.goto('/login')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
}

/** Logs the first search result for `query` to lunch today; returns its name. */
async function logFood(page, query) {
  await page.goto('/log?meal=lunch')
  await page.locator('#log-common-search').fill(query)
  const first = page.getByRole('button', { name: /^Select / }).first()
  await expect(first).toBeVisible()
  const name = (await first.getAttribute('aria-label'))?.replace(/^Select /, '').split(',')[0]
  await first.click()
  await page.getByRole('button', { name: 'Add to food log' }).click()
  await expect(page.locator('.toast')).toContainText('added to lunch')
  return name
}

const pushed = (page) =>
  page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/sync') &&
      response.request().method() === 'POST' &&
      response.ok(),
    { timeout: 15000 },
  )

const removeButton = (page, food) =>
  page.getByRole('button', { name: new RegExp(`^Remove ${food}`) })

test.describe('Device sync', () => {
  test('a food logged on one device appears on the other, and a deletion follows', async ({
    page,
    browser,
    baseURL,
    errors,
  }) => {
    const email = uniqueEmail('sync-two')
    await signUp(page, email)
    const sent = pushed(page)
    const food = await logFood(page, 'banana')
    await sent

    const phone = await newDevice(browser, baseURL)
    await signIn(phone.page, email)
    await phone.page.goto('/log')
    await expect(removeButton(phone.page, food)).toHaveCount(1)

    // Profile → Account says when it last synced.
    await phone.page.goto('/profile')
    const account = phone.page.getByRole('region', { name: 'Account' })
    await expect(account.getByRole('status').first()).toContainText(/Synced/)

    // The phone deletes it; the laptop picks that up when it syncs again.
    await phone.page.goto('/log')
    const deleted = pushed(phone.page)
    await removeButton(phone.page, food).click()
    await deleted
    await page.goto('/profile')
    await page.getByRole('button', { name: 'Sync now' }).click()
    await expect(
      page.getByRole('region', { name: 'Account' }).getByRole('status').first(),
    ).toContainText(/Synced/)
    await page.goto('/log')
    await expect(removeButton(page, food)).toHaveCount(0)

    await phone.context.close()
    expect(errors).toEqual([])
  })

  test('entries saved offline sync once the device is back online', async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    const email = uniqueEmail('sync-offline')
    await signUp(page, email)
    await page.goto('/profile')
    await expect(page.getByRole('button', { name: 'Sync now' })).toBeVisible()

    // No service worker yet, so pages cannot load offline: open them first,
    // then move around inside the app.
    await page.goto('/log?meal=lunch')
    // The food list loads with the search, so search before going offline.
    await page.locator('#log-common-search').fill('yogurt')
    const first = page.getByRole('button', { name: /^Select / }).first()
    await expect(first).toBeVisible()
    await context.setOffline(true)
    const food = (await first.getAttribute('aria-label'))?.replace(/^Select /, '').split(',')[0]
    await first.click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    // Saving never waits on sync; the status says it is waiting.
    await expect(page.locator('.toast')).toContainText('added to lunch')
    await page.getByRole('navigation').getByRole('link', { name: 'Profile' }).first().click()
    await page.getByRole('button', { name: 'Sync now' }).click()
    await expect(
      page.getByRole('region', { name: 'Account' }).getByRole('status').first(),
    ).toContainText('Waiting for a connection')

    const sent = pushed(page)
    await context.setOffline(false)
    await sent

    const phone = await newDevice(browser, baseURL)
    await signIn(phone.page, email)
    await phone.page.goto('/log')
    await expect(removeButton(phone.page, food)).toHaveCount(1)
    await phone.context.close()
  })
})

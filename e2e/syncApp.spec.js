// Device sync in the app: two browsers signed in to one account,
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

/** Opens the sign-out dialog; `remove` ticks "Also remove my entries from this browser". */
async function startSignOut(page, { remove = false } = {}) {
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click()
  const dialog = page.getByRole('dialog', { name: 'Sign out?' })
  if (remove) await dialog.getByLabel('Also remove my entries from this browser').check()
  await dialog.getByRole('button', { name: /^Sign out/ }).click()
  return dialog
}

test.describe('Device sync', () => {
  // Two devices, each signing in (slow password checks), then waiting for sync.
  test.describe.configure({ timeout: 60_000 })
  // Two browsers, sign-ups and real sync rounds: slower than one page, more so in parallel.
  test.describe.configure({ timeout: 60000 })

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

  test('guest entries: "Not now" hides the card and is remembered', async ({ page }) => {
    await logFood(page, 'banana')
    await signUp(page, uniqueEmail('sync-later'))
    const card = page.getByRole('region', { name: 'Entries from before you signed in' })
    await expect(card).toContainText('1 entry from before you signed in')
    await card.getByRole('button', { name: 'Not now' }).click()
    await expect(card).toBeHidden()
    // The card can only appear once the app knows sync is on: wait for that
    // answer instead of a fixed pause, then check it stayed away.
    const syncKnown = page.waitForResponse('**/api/sync/status')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
    await syncKnown
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    )
    await expect(card).toBeHidden()
  })

  test('guest entries: "Add them" puts them in the account, then removes the guest copy', async ({
    page,
  }) => {
    const toast = await logFood(page, 'banana')
    await signUp(page, uniqueEmail('sync-add'))
    const card = page.getByRole('region', { name: 'Entries from before you signed in' })
    await expect(card).toContainText('1 entry from before you signed in')
    const sent = pushed(page)
    await card.getByRole('button', { name: 'Add them' }).click()
    await expect(card).toBeHidden()
    await sent
    await page.goto('/log')
    await expect(removeButton(page, toast)).toHaveCount(1)
    // Once synced, the guest copy is removed from the browser.
    await expect.poll(() => page.evaluate(() => localStorage.getItem('cnp.foodLog.v1'))).toBeNull()
  })

  test("don't ask again is remembered", async ({ page }) => {
    await logFood(page, 'rice')
    await signUp(page, uniqueEmail('sync-never'))
    const card = page.getByRole('region', { name: 'Entries from before you signed in' })
    await card.getByRole('button', { name: 'Don’t ask again' }).click()
    await expect(card).toBeHidden()
    // The card can only appear once the app knows sync is on: wait for that
    // answer instead of a fixed pause, then check it stayed away.
    const syncKnown = page.waitForResponse('**/api/sync/status')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
    await syncKnown
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    )
    await expect(card).toBeHidden()
    // The guest entries were left alone.
    expect(await page.evaluate(() => localStorage.getItem('cnp.foodLog.v1'))).not.toBeNull()
  })

  test('download includes the server copy; delete removes it and this browser’s copy', async ({
    page,
  }) => {
    await signUp(page, uniqueEmail('sync-delete'))
    const sent = pushed(page)
    const food = await logFood(page, 'yogurt')
    await sent

    await page.goto('/profile')
    // The server copy is added only once the page knows sync is on.
    await expect(page.getByRole('heading', { name: 'Sync between devices' })).toBeVisible()
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /Download/ }).click()
    const file = JSON.parse(
      await (
        await (await download).createReadStream()
      )
        .toArray()
        .then((parts) => Buffer.concat(parts).toString('utf8')),
    )
    expect(file.serverCopy.some((record) => record.kind === 'food')).toBe(true)

    await page.getByRole('button', { name: 'Delete my synced data' }).click()
    await page.getByRole('button', { name: 'Yes, delete' }).click()
    await expect(page.getByText('Your synced data was deleted.')).toBeVisible()
    const remaining = await page.evaluate(async () => {
      const response = await fetch('/api/sync?after=0', { credentials: 'include' })
      return (await response.json()).records.length
    })
    expect(remaining).toBe(0)
    await page.goto('/log')
    await expect(removeButton(page, food)).toHaveCount(0)
  })

  test('signing out right after logging sends the entry first, so removing it here loses nothing', async ({
    page,
    errors,
  }) => {
    const email = uniqueEmail('sync-signout')
    await signUp(page, email)
    // Changes wait a few seconds before they are sent; sign out within that wait.
    const food = await logFood(page, 'banana')
    await startSignOut(page, { remove: true })
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
    await page.goto('/log')
    await expect(removeButton(page, food)).toHaveCount(0)

    await signIn(page, email)
    await page.goto('/log')
    await expect(removeButton(page, food)).toHaveCount(1)
    expect(errors).toEqual([])
  })

  test('a sync still running at sign-out finishes first, so no request is refused', async ({
    page,
    errors,
  }) => {
    await signUp(page, uniqueEmail('sync-inflight'))
    await page.goto('/profile')
    await expect(page.getByRole('button', { name: 'Sync now' })).toBeVisible()
    // Hold the next pull until the sign-out has gone through (or, once sign-out
    // waits for the sync, for a second), so the pull reaches an ended session.
    let release
    const held = new Promise((resolve) => (release = resolve))
    await page.route(
      (url) => url.pathname === '/api/sync',
      async (route) => {
        if (route.request().method() === 'GET') await held
        await route.fallback()
      },
    )
    const pulling = page.waitForRequest(
      (request) => request.url().includes('/api/sync?') && request.method() === 'GET',
    )
    await page.getByRole('button', { name: 'Sync now' }).click()
    await pulling
    const signedOut = page.waitForResponse('**/api/auth/logout')
    await startSignOut(page)
    await Promise.race([signedOut, page.waitForTimeout(1000)])
    release()
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('entries the account has not received yet are not removed from this browser', async ({
    page,
  }) => {
    await signUp(page, uniqueEmail('sync-unsent'))
    await page.goto('/profile')
    await expect(page.getByRole('button', { name: 'Sync now' })).toBeVisible()
    // The account cannot take changes for now; signing in and out still works.
    let refuse = true
    await page.route(
      (url) => url.pathname === '/api/sync',
      (route) =>
        refuse && route.request().method() === 'POST'
          ? route.fulfill({ status: 503, json: { message: 'Try again soon.' } })
          : route.fallback(),
    )
    const food = await logFood(page, 'yogurt')
    const dialog = await startSignOut(page, { remove: true })
    await expect(dialog.getByRole('alert')).toContainText('haven’t reached your account yet')
    await expect(dialog.getByRole('button', { name: 'Sign out and remove' })).toBeFocused()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByRole('banner').getByRole('button', { name: 'Sign out' })).toBeVisible()
    await expect(removeButton(page, food)).toHaveCount(1)

    // Once the account can take them, the same sign-out goes through.
    refuse = false
    await startSignOut(page, { remove: true })
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
    await expect(removeButton(page, food)).toHaveCount(0)
  })
})

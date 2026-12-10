// The Privacy page (plan task Q8), from the approved docs/PRIVACY_DRAFT.md.
import { test, expect } from './fixtures.js'

test('the footer and sign-up link to Privacy; it covers the main choices', async ({ page }) => {
  await page.goto('/about')
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click()
  await expect(page).toHaveURL(/\/privacy$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible()
  for (const heading of [
    'You can use it without an account',
    'AI features (Claude, by Anthropic)',
    'Your choices',
    'Students under 18',
  ])
    await expect(page.getByRole('heading', { level: 2, name: heading })).toBeVisible()
  await expect(page.getByText('Effective:', { exact: false })).toBeVisible()

  await page.goto('/signup')
  await page.getByRole('link', { name: 'How we handle your data' }).click()
  await expect(page).toHaveURL(/\/privacy$/)
})

test('the sync section appears only while sync is switched on', async ({ page }) => {
  // The test server has sync on.
  await page.goto('/privacy')
  const sync = page.getByRole('heading', { level: 2, name: 'Syncing between your devices' })
  await expect(sync).toBeVisible()
  await page.route('**/api/sync/status', (route) => route.fulfill({ json: { enabled: false } }))
  await page.reload()
  await expect(page.getByRole('heading', { level: 2, name: 'Your choices' })).toBeVisible()
  await expect(sync).toHaveCount(0)
  await expect(page.getByText('Delete my synced data', { exact: false })).toHaveCount(0)
})

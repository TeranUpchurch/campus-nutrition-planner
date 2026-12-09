// A returning student's pages (docs/UX_PLAN.md, phase 2b: U11-U13).
import { test, expect, VALID_PROFILE } from './fixtures.js'

test('Dining folds the school picker into "Change school", with focus following', async ({
  page,
  errors,
}) => {
  await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
  await page.goto('/dining')
  const change = page.getByRole('button', { name: 'Change school' })
  await expect(change).toBeVisible()
  await expect(page.getByLabel('Your school')).toHaveCount(0)
  await change.click()
  await expect(page.getByLabel('Your school')).toBeFocused()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('button', { name: 'Change school' })).toBeFocused()
  expect(errors).toEqual([])
})

test('an empty week is one message, not seven empty days', async ({ page }) => {
  await page.goto('/schedule')
  await expect(page.getByText('Your schedule is empty.', { exact: false })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Monday', exact: true })).toHaveCount(0)
})

test('on a phone, Save profile stays in view while editing', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.addInitScript((profile) => {
    localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
  }, VALID_PROFILE)
  await page.goto('/profile')
  await page.getByLabel('Age (years)').fill('21')
  await expect(page.getByRole('button', { name: 'Save profile' })).toBeInViewport()
})

// Allergen notes where students choose by label (AGENT_NOTES issue 38).
import { test, expect } from './fixtures.js'

test('choosing a dietary label shows the allergen note next to it', async ({ page, errors }) => {
  await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
  await page.goto('/dining')
  const filter = page.getByLabel('Dietary label')
  await expect(filter).toBeVisible()
  const note = page.getByText('Labels come from the dining menu and can be incomplete.', {
    exact: false,
  })
  await expect(note).toHaveCount(0)
  await filter.selectOption('Vegan')
  await expect(note).toBeVisible()
  await expect(filter).toHaveAttribute('aria-describedby', 'dining-diet-note')
  expect(errors).toEqual([])
})

test('the profile restrictions mention checking with dining staff', async ({ page }) => {
  await page.goto('/profile')
  await expect(page.getByText('with a food allergy always check with dining staff')).toBeVisible()
})

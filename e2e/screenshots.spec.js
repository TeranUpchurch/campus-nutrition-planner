// README screenshots: `npm run screenshots` writes docs/screenshots/*.png. They use
// the synthetic test menu, so no school's real menu is copied into the repo. Skipped
// in normal test runs and CI.
import { test, expect, VALID_PROFILE, addDays, campusInstant, campusToday } from './fixtures.js'

test.skip(!process.env.SCREENSHOTS, 'Run with SCREENSHOTS=1 (npm run screenshots)')
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })

const shot = (page, name) => page.screenshot({ path: `docs/screenshots/${name}.png` })
// Puts an element near the top of the screen, under a little breathing room.
const scrollToTop = (locator) =>
  locator.evaluate((element) =>
    window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 24),
  )

test('README screenshots', async ({ page }) => {
  // A day the test menu fully covers.
  const day = addDays(campusToday(), 1)
  await page.addInitScript((profile) => {
    localStorage.setItem('cnp.school.v1', 'pacific')
    localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
  }, VALID_PROFILE)

  // Morning: the whole day's plan is still ahead.
  await page.clock.setFixedTime(campusInstant(day, '07:00'))
  await page.goto('/meal-plan')
  await expect(page.getByText('Menu-based plan')).toBeVisible()
  await scrollToTop(page.locator('.planner-meal').first())
  await shot(page, 'meal-plan')

  // Lunchtime: picks for lunch, then the whole lunch logged in a tap each.
  await page.clock.setFixedTime(campusInstant(day, '12:15'))
  await page.goto('/dining')
  const picks = page.locator('.dining-picks')
  await expect(picks).toBeVisible()
  await scrollToTop(page.locator('.dining__filters'))
  await shot(page, 'dining')
  const logLinks = page.locator('.dining__meal .dining-food').getByRole('link', { name: /^Log / })
  const count = await logLinks.count()
  for (let index = 0; index < count; index += 1) {
    await logLinks.nth(index).click()
    await expect(page.locator('.toast')).toContainText('added to')
  }

  await page.goto('/')
  await expect(page.getByText(`${count} foods logged`).first()).toBeVisible()
  await shot(page, 'today')
})

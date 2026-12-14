// A returning student's pages (docs/UX_PLAN.md, phase 2b: U11-U13).
import AxeBuilder from '@axe-core/playwright'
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

test('Today leads with the calories left and shows each meal’s calories', async ({
  page,
  errors,
}) => {
  await page.addInitScript((profile) => {
    localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
  }, VALID_PROFILE)
  await page.goto('/log?meal=breakfast')
  await page.locator('#log-common-search').fill('banana')
  await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
  await page.getByRole('button', { name: 'Add to food log' }).click()
  await expect(page.locator('.toast')).toContainText('added to breakfast')
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
  const calories = page.getByRole('article', { name: 'Calories overview' })
  await expect(calories).toContainText(/[\d,]+ kcal left of your goal\./)
  await expect(calories).toContainText('kcal eaten')
  const meals = page.getByRole('region', { name: "Today's meals" })
  await expect(meals.getByRole('heading', { name: /^Breakfast \d+ kcal$/ })).toBeVisible()
  await expect(meals.getByRole('heading', { name: 'Lunch', exact: true })).toBeVisible()
  // Personal details live on Profile now, not on the page opened every day.
  await expect(page.getByText('Your personal metrics')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Dining shows whether the hall is open, and each food’s calories under its name', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
  await page.goto('/dining')
  await expect(page.locator('.dining__status')).toContainText('Open')
  await expect(page.locator('.dining-food__kcal').first()).toContainText(/\d+ kcal/)
})

test('on a phone, the menu starts on the first screen of Dining', async ({ page, errors }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
  await page.goto('/dining')
  // The menu's first block (the picks) starts above the bottom navigation bar.
  const first = page.locator('.dining-picks')
  await expect(first).toBeVisible()
  const top = await first.evaluate((block) => block.getBoundingClientRect().top + window.scrollY)
  const navTop = await page
    .getByRole('navigation', { name: 'Main' })
    .evaluate((nav) => nav.getBoundingClientRect().top)
  expect(top).toBeLessThan(navTop - 40)
  // What moved off the top is still on the page.
  await expect(page.getByRole('button', { name: 'Reload menu' })).toBeVisible()
  await expect(page.getByText(/^Menu checked/)).toBeVisible()
  await expect(page.getByText('Dining hours are shown in campus local time.')).toBeVisible()
  expect(errors).toEqual([])
})

test('opening Meal timing leaves the button where it was', async ({ page, errors }) => {
  await page.addInitScript((profile) => {
    localStorage.setItem('cnp.school.v1', 'pacific')
    localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
  }, VALID_PROFILE)
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/meal-plan')
    const toggle = page.getByText('Meal timing', { exact: true })
    await expect(toggle).toBeVisible()
    const before = await toggle.boundingBox()
    await toggle.click()
    await expect(page.getByLabel('Time to eat')).toBeVisible()
    const after = await toggle.boundingBox()
    expect(Math.abs(after.x - before.x), `moved sideways at ${width}px`).toBeLessThan(1)
  }
  expect(errors).toEqual([])
})

test('a first visit can narrow the school cards, then opens that school', async ({
  page,
  errors,
}) => {
  await page.goto('/dining')
  const find = page.getByLabel('Find your school')
  await expect(page.getByText(/^\d+ schools so far\.$/)).toBeVisible()
  await find.fill('purdue')
  await expect(page.getByText('1 school matches.')).toBeVisible()
  await find.fill('no such campus')
  await expect(page.getByText('No school matches “no such campus” yet.')).toBeVisible()
  await expect(page.locator('.dining__school-cards li')).toHaveCount(0)
  await find.fill('Crossroads')
  const results = await new AxeBuilder({ page })
    .include('.dining__welcome')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(results.violations).toEqual([])
  await page.getByRole('button', { name: /UC Berkeley/ }).click()
  await expect(page.getByRole('button', { name: 'Change school' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('cnp.school.v1'))).toBe('uc-berkeley')
  expect(errors).toEqual([])
})

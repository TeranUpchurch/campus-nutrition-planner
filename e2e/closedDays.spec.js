// A hall that is closed for a break: every page says so, in the school's own dates,
// and offers another way to log. Found on 2026-12-21, when most schools were closed
// and Dining said only "No menu published", Meal Plan "Nothing left to plan".
import { test, expect, VALID_PROFILE, testMenu, campusInstant } from './fixtures.js'
import { finishPlan, preparePlan } from '../shared/planner.js'

const DAY = '2026-12-21'
const HOURS = {
  daily: [],
  weekly: [
    { name: 'Café Closed', hours: 'Dec 21 - Jan 3' },
    { name: 'Breakfast', hours: 'Mon-Fri, 7:00 am - 10:00 am' },
  ],
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(campusInstant(DAY, '12:00'))
  await page.addInitScript((profile) => {
    localStorage.setItem('cnp.school.v1', 'pacific')
    localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
  }, VALID_PROFILE)
})

const closeTheHall = (page, hours = HOURS) =>
  page.route('**/api/dining/pacific*', async (route) => {
    const menu = testMenu(new URL(route.request().url()).searchParams.get('date') || undefined)
    await route.fulfill({ json: { ...menu, hours, meals: [] } })
  })

test('Dining and Log Food name the break, and Dining leads to logging another way', async ({
  page,
  errors,
}) => {
  await closeTheHall(page)
  await page.goto('/log?source=dining')
  await expect(page.getByRole('heading', { name: 'Closed Dec 21 – Jan 3' })).toBeVisible()
  await page.goto('/dining')
  await expect(page.getByRole('heading', { name: 'Closed Dec 21 – Jan 3' })).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: 'Log food' }).click()
  await expect(page).toHaveURL(/\/log\?source=common$/)
  await expect(page.getByRole('heading', { name: 'Choose a common food' })).toBeVisible()
  expect(errors).toEqual([])
})

test('a day without a menu and without a stated break still offers logging', async ({ page }) => {
  await closeTheHall(page, { daily: [], weekly: [] })
  await page.goto('/dining')
  await expect(page.getByRole('heading', { name: 'No menu published for this date' })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: 'Log food' })).toBeVisible()
})

test('Meal Plan says the hall is closed instead of offering to plan tomorrow', async ({
  page,
  errors,
}) => {
  await closeTheHall(page)
  // The server's own planner on the closed hall's menu (the test API always serves food).
  await page.route('**/api/plans/generate', async (route) => {
    const asked = route.request().postDataJSON()
    const menu = { ...testMenu(asked.date), hours: HOURS, meals: [] }
    const now = campusInstant(DAY, '12:00')
    const plan = finishPlan(preparePlan(asked, menu, { now }), { id: `closed-${asked.date}`, now })
    await route.fulfill({ json: { plan } })
  })
  await page.goto('/meal-plan')
  await expect(page.getByText('The dining hall is closed Dec 21 – Jan 3.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Plan tomorrow' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Your projected day' })).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('link', { name: 'Log food' })).toBeVisible()
  await page.getByRole('button', { name: 'Next 7 days' }).click()
  await expect(page.getByText('The dining hall is closed Dec 21 – Jan 3.').first()).toBeVisible()
  expect(errors).toEqual([])
})

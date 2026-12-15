// Features working together, as a student uses them (AGENT_NOTES issue 99):
// Schedule, Dining -> Log Food -> Dashboard, Profile -> targets, Meal Plan
// logging, swapping and keeping, theme and navigation. Runs in Chrome at desktop
// size and in WebKit at iPhone size (playwright.config.js).
import AxeBuilder from '@axe-core/playwright'
import {
  test,
  expect,
  VALID_PROFILE,
  addDays,
  campusInstant,
  campusToday,
  settled,
  testMenu,
} from './fixtures.js'

const withProfile = (page) =>
  page.addInitScript((profile) => {
    localStorage.setItem('cnp.school.v1', 'pacific')
    localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
  }, VALID_PROFILE)

test.describe('Schedule', () => {
  async function addEvent(page, { title, type = 'Class', days, start, end, location = '' }) {
    await page.getByLabel('Event name').fill(title)
    await page.getByLabel('Event type').selectOption({ label: type })
    for (const day of days) await page.getByRole('checkbox', { name: day, exact: true }).check()
    await page.getByLabel('Start time').fill(start)
    await page.getByLabel('End time').fill(end)
    if (location) await page.getByLabel('Location (optional)').fill(location)
    await page.getByRole('button', { name: 'Add event' }).click()
  }
  const dayColumn = (page, day) => page.getByRole('region', { name: day, exact: true })

  test('add, warn about overlaps, edit, delete, and keep the week after a reload', async ({
    page,
    errors,
  }) => {
    await page.goto('/schedule')
    // An empty form explains what is missing and focuses the first field.
    await page.getByRole('button', { name: 'Add event' }).click()
    await expect(page.getByText('Enter an event name.')).toBeVisible()
    await expect(page.getByLabel('Event name')).toBeFocused()

    await addEvent(page, {
      title: 'Chemistry 101',
      days: ['Monday', 'Wednesday'],
      start: '09:00',
      end: '10:15',
      location: 'Science Hall 204',
    })
    await expect(page.getByRole('status').filter({ hasText: 'Chemistry 101 added' })).toBeVisible()
    await expect(dayColumn(page, 'Monday')).toContainText('Chemistry 101')
    await expect(dayColumn(page, 'Wednesday')).toContainText('Chemistry 101')
    await expect(dayColumn(page, 'Tuesday')).not.toContainText('Chemistry 101')

    // End before start is refused with a reason.
    await page.getByLabel('Event name').fill('Backwards shift')
    await page.getByRole('checkbox', { name: 'Friday', exact: true }).check()
    await page.getByLabel('Start time').fill('17:00')
    await page.getByLabel('End time').fill('09:00')
    await page.getByRole('button', { name: 'Add event' }).click()
    await expect(page.getByText('End time must be after start time on the same day.')).toBeVisible()
    await page.getByLabel('Event name').fill('')
    await page.getByRole('checkbox', { name: 'Friday', exact: true }).uncheck()

    // An overlapping event is allowed, with a warning first.
    await page.getByLabel('Event name').fill('Gym')
    await page.getByLabel('Event type').selectOption({ label: 'Workout' })
    await page.getByRole('checkbox', { name: 'Monday', exact: true }).check()
    await page.getByLabel('Start time').fill('10:00')
    await page.getByLabel('End time').fill('11:00')
    await expect(page.getByText('This event overlaps with:')).toBeVisible()
    await page.getByRole('button', { name: 'Add event' }).click()
    await expect(page.locator('.schedule__count')).toHaveText('2 events')

    // Edit: the form fills in and Save changes updates both days.
    await page.getByRole('button', { name: 'Edit Chemistry 101 on Monday' }).click()
    await expect(page.getByLabel('Event name')).toHaveValue('Chemistry 101')
    await page.getByLabel('End time').fill('10:45')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(dayColumn(page, 'Wednesday')).toContainText(/10:45|10:45 AM/i)

    await page.reload()
    await expect(page.locator('.schedule__count')).toHaveText('2 events')
    await page.getByRole('button', { name: 'Delete Gym from all days' }).click()
    await expect(page.locator('.schedule__count')).toHaveText('1 event')
    await expect(dayColumn(page, 'Monday')).not.toContainText('Gym')

    // Delete can be undone from the toast, and the undo is saved.
    const toast = page.locator('.toast')
    await expect(toast).toContainText('Gym removed from all its scheduled days and saved.')
    await toast.getByRole('button', { name: 'Undo' }).click()
    await expect(toast).toContainText('Gym is back on your schedule.')
    await expect(page.locator('.schedule__count')).toHaveText('2 events')
    await page.reload()
    await expect(dayColumn(page, 'Monday')).toContainText('Gym')
    expect(errors).toEqual([])
  })
})

test.describe('Food flows between pages', () => {
  test('a double click on a dining Log logs one serving, not two', async ({ page, errors }) => {
    await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
    await page.goto('/dining')
    const log = page
      .locator('.dining__meal .dining-food')
      .first()
      .getByRole('link', { name: /^Log / })
    const logged = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('cnp.foodLog.v1') || '[]').length)
    await log.dblclick()
    await expect(page.locator('.toast')).toContainText('added to')
    // Still on Dining (the second click did not open the review page), one entry.
    await expect(page).toHaveURL(/\/dining$/)
    expect(await logged()).toBe(1)
    // A separate tap logs another serving.
    await log.click()
    await expect.poll(logged).toBe(2)
    expect(errors).toEqual([])
  })

  test('a dining food logs in one tap, Undo takes it back, and it counts on Today', async ({
    page,
    errors,
  }) => {
    await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
    await page.goto('/dining')
    // Open every station so each food card is reachable.
    for (const station of await page.locator('.dining__station-heading').all()) {
      if (!(await station.evaluate((node) => node.parentElement.open))) await station.click()
    }
    const log = page.getByRole('link', { name: /^Log Test/ }).first()
    const food = (await log.getAttribute('aria-label')).replace(/^Log /, '')
    const toast = page.locator('.toast')

    // One tap: still on Dining, with Undo in the toast.
    await log.click()
    await expect(toast).toContainText(`${food} added to`)
    await expect(page).toHaveURL(/\/dining$/)
    await toast.getByRole('button', { name: 'Undo' }).click()
    await expect(toast).toContainText(`${food} removed.`)

    await log.click()
    await expect(toast).toContainText(`${food} added to`)
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link').first().click()
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
    // One food, not two: the undone tap left nothing behind.
    await expect(page.locator('.dashboard__sample')).toHaveText('1 food logged')
    await expect(page.getByRole('article', { name: 'Calories overview' })).not.toContainText(
      /^\s*0\s*kcal/,
    )
    await expect(page.getByRole('region', { name: "Today's meals" })).toContainText(food)
    expect(errors).toEqual([])
  })

  test('a dining food without published calories opens the review instead', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
    await page.route('**/api/dining/pacific*', (route) => {
      const menu = testMenu(new URL(route.request().url()).searchParams.get('date') || undefined)
      menu.meals[0].stations[0].items[0].nutrition = []
      return route.fulfill({ json: menu })
    })
    await page.goto('/dining')
    await page.getByRole('button', { name: 'All meals' }).click()
    await page.getByRole('link', { name: 'Log Test oatmeal' }).click()
    await expect(page).toHaveURL(/\/log\?/)
    await expect(page.getByRole('button', { name: 'Add to food log' })).toBeVisible()
  })

  test('Dining picks foods for your targets, logs one in a tap, and respects your diet', async ({
    page,
    errors,
  }) => {
    await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
    await page.goto('/dining')
    await page.getByRole('button', { name: 'Dinner', exact: true }).click()
    const picks = page.getByRole('region', { name: 'Picks for your targets' })
    // Salmon is the dinner protein; roasted vegetables are a side, not a pick.
    await expect(picks.getByRole('heading', { name: 'Test salmon' })).toBeVisible()
    await expect(picks.getByRole('heading', { name: 'Test roasted vegetables' })).toHaveCount(0)
    await expect(picks).toContainText('Using general targets.')
    await picks.getByRole('link', { name: 'Log Test salmon' }).click()
    await expect(page.locator('.toast')).toContainText('Test salmon added to dinner.')
    // Logging a pick leaves the picks where they were.
    await expect(picks.getByRole('heading', { name: 'Test salmon' })).toBeVisible()
    // Searching hides the picks: the student is looking for something else.
    await page.getByLabel('Search foods or ingredients').fill('rice')
    await expect(picks).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('Dining picks only foods labeled for a vegan diet, so none here', async ({ page }) => {
    await page.addInitScript(
      (profile) => {
        localStorage.setItem('cnp.school.v1', 'pacific')
        localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
      },
      { ...VALID_PROFILE, dietPreference: 'vegan' },
    )
    await page.goto('/dining')
    await page.getByRole('button', { name: 'Lunch', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Test grilled chicken' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Picks for your targets' })).toHaveCount(0)
  })

  test('a log entry can be moved to yesterday, but not to a future day', async ({ page }) => {
    await page.goto('/log?meal=breakfast')
    const today = campusToday()
    const date = page.locator('#log-date')
    await expect(date).toHaveValue(today)
    await expect(date).toHaveAttribute('max', today)
    await date.fill(addDays(today, -1))
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await expect(page.locator('.toast')).toContainText('added to breakfast')
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.foodLog.v1')))
    expect(stored[0].date).toBe(addDays(today, -1))
    // Today's journal does not list yesterday's food.
    await date.fill(today)
    await expect(page.getByRole('button', { name: 'Remove Banana, raw' })).toHaveCount(0)
  })

  test('Dashboard totals round to two decimals', async ({ page }) => {
    await page.goto('/log?meal=lunch')
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await expect(page.locator('.toast')).toContainText('added to lunch')
    await page.goto('/')
    // A banana has 0.9324 g protein: the card and the row both say 0.93.
    const card = page.getByRole('article', { name: 'Protein overview' })
    await expect(card).toContainText('0.93')
    await expect(card).not.toHaveText(/\.\d{3}/)
  })

  test('the Profile preview and the Dashboard show the same calorie target', async ({ page }) => {
    await withProfile(page)
    await page.goto('/profile')
    const energy = page.locator('.profile__preview-energy')
    await expect(energy).toContainText('kcal/day')
    const target = (await energy.textContent()).match(/([\d,]+) kcal\/day/)[1]
    await page.goto('/')
    await expect(page.getByRole('article', { name: 'Calories overview' })).toContainText(
      `of ${target} kcal`,
    )
  })
})

/** 0 for Monday through 6 for Sunday. */
const weekdayIndex = (date) => (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7

test.describe('Switching the day on Log Food', () => {
  test('arrows, the date picker and Back to today move the log between days', async ({
    page,
    errors,
  }) => {
    const today = campusToday()
    const yesterday = addDays(today, -1)
    await page.goto('/log?meal=lunch')
    const name = page.locator('#log-date-name')
    const previous = page.getByRole('button', { name: /^Previous day,/ })
    const next = page.getByRole('button', { name: /^Next day/ })
    await expect(name).toContainText('Today')
    await expect(next).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Back to today' })).toHaveCount(0)

    // One day back: the label, the field and the address follow.
    await previous.click()
    await expect(name).toContainText('Yesterday')
    await expect(page.locator('#log-date')).toHaveValue(yesterday)
    await expect(page).toHaveURL(new RegExp(`date=${yesterday}`))
    await expect(next).toBeEnabled()

    // Food logged now lands on that day, and the journal shows that day.
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await expect(page.locator('.toast')).toContainText('added to lunch')
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.foodLog.v1')))
    expect(stored.map((entry) => entry.date)).toEqual([yesterday])
    const journal = page.locator('.log-food__journal')
    await expect(journal).toContainText('Banana, raw')

    // A reload keeps the day.
    await page.reload()
    await expect(name).toContainText('Yesterday')
    await expect(journal).toContainText('Banana, raw')

    // Further back, then straight to today: today's log is empty.
    await previous.click()
    await expect(page.locator('#log-date')).toHaveValue(addDays(today, -2))
    await page.getByRole('button', { name: 'Back to today' }).click()
    await expect(name).toContainText('Today')
    await expect(page).not.toHaveURL(/date=/)
    await expect(journal).not.toContainText('Banana, raw')

    // The date field still jumps anywhere; the Log link in the menu returns to today.
    await page.locator('#log-date').fill(yesterday)
    await expect(journal).toContainText('Banana, raw')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Log' }).click()
    await expect(name).toContainText('Today')
    expect(errors).toEqual([])
  })

  test('the week strip marks days with food and switches days', async ({ page, errors }) => {
    const today = campusToday()
    const yesterday = addDays(today, -1)
    await page.goto(`/log?meal=lunch&date=${yesterday}`)
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await expect(page.locator('.toast')).toContainText('added to lunch')

    // The week strip is on Home (docs/UX_PLAN.md, U9).
    await page.goto(`/?date=${yesterday}`)
    const week = page.getByRole('list', { name: 'This week' })
    const current = week.locator('[aria-current="date"]')
    await expect(current).toHaveAccessibleName(/1 food logged$/)
    await expect(current.locator('.week-strip__dot--logged')).toHaveCount(1)
    // Days after today cannot be chosen.
    const afterToday = week.getByRole('button', { name: /not yet$/ })
    for (const button of await afterToday.all()) await expect(button).toBeDisabled()

    // Tapping a day on the strip switches to it, if that day is in this week.
    if (weekdayIndex(today) > 0) {
      await week
        .getByRole('button', { name: /0 foods logged$/ })
        .last()
        .click()
      await expect(page.locator('#dashboard-date')).toHaveValue(today)
    }
    expect(errors).toEqual([])
  })

  test('a future or broken day in the address opens today', async ({ page }) => {
    for (const value of [addDays(campusToday(), 3), '2026-02-30', 'tomorrow']) {
      await page.goto(`/log?date=${value}`)
      await expect(page.locator('#log-date')).toHaveValue(campusToday())
      await expect(page.locator('#log-date-name')).toContainText('Today')
    }
  })
})

test.describe('Copying meals and days', () => {
  const logBanana = async (page, date, meal) => {
    await page.goto(`/log?meal=${meal}&date=${date}`)
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await expect(page.locator('.toast')).toContainText(`added to ${meal}`)
  }
  const storedDates = (page) =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem('cnp.foodLog.v1')).map(
        (entry) => `${entry.date} ${entry.meal}`,
      ),
    )

  test('copy yesterday’s breakfast into today, then undo', async ({ page, errors }) => {
    const today = campusToday()
    const yesterday = addDays(today, -1)
    await logBanana(page, yesterday, 'breakfast')
    await page.getByRole('button', { name: 'Back to today' }).click()

    const copy = page.getByRole('button', { name: 'Copy 1 food from yesterday (Breakfast)' })
    await copy.click()
    await expect(page.locator('.toast')).toContainText('1 food copied to today.')
    await expect(copy).toHaveCount(0)
    const journal = page.locator('.log-food__journal')
    await expect(journal).toContainText('Banana, raw')
    expect((await storedDates(page)).sort()).toEqual(
      [`${today} breakfast`, `${yesterday} breakfast`].sort(),
    )

    await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
    await expect(page.locator('.toast')).toContainText('Copy undone; 1 food removed.')
    expect(await storedDates(page)).toEqual([`${yesterday} breakfast`])
    await expect(copy).toBeVisible()
    expect(errors).toEqual([])
  })

  test('copy a past day or one of its meals to today, once', async ({ page, errors }) => {
    const today = campusToday()
    const twoDaysAgo = addDays(today, -2)
    await logBanana(page, twoDaysAgo, 'breakfast')
    await page.getByRole('radio', { name: 'Dinner' }).check()
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await expect(page.locator('.toast')).toContainText('added to dinner')

    // One meal first; its button then says Copied and cannot copy again.
    const dinner = page.getByRole('button', { name: 'Copy to today (Dinner)' })
    await dinner.click()
    await expect(page.locator('.toast')).toContainText('1 food copied to today.')
    await expect(page.getByRole('button', { name: 'Copied (Dinner)' })).toBeDisabled()

    // The whole day then copies only what is left (breakfast); the day stays on screen.
    await page.getByRole('button', { name: 'Copy this day to today' }).click()
    await expect(page.locator('.toast')).toContainText('1 food copied to today.')
    await expect(page.locator('#log-date')).toHaveValue(twoDaysAgo)
    await expect(page.getByRole('button', { name: 'Copied', exact: true })).toBeDisabled()
    expect((await storedDates(page)).filter((line) => line.startsWith(today)).sort()).toEqual([
      `${today} breakfast`,
      `${today} dinner`,
    ])
    await expect(page.getByRole('button', { name: 'Copied (Breakfast)' })).toBeDisabled()
    // Today has no copy buttons: there is no later day to copy to.
    await page.getByRole('button', { name: 'Back to today' }).click()
    await expect(page.getByRole('button', { name: /^Copy (to today|this day)/ })).toHaveCount(0)
    expect(errors).toEqual([])
  })
})

test.describe('Quick add', () => {
  test('logs calories and macros without a food, once per tap', async ({ page, errors }) => {
    await page.goto('/log?source=manual&meal=lunch')
    const form = page.getByRole('form', { name: 'Quick add' })
    const submit = form.getByRole('button', { name: 'Quick add to lunch' })

    // Calories are required, and an extra zero is caught.
    await submit.click()
    await expect(page.locator('#quick-calories-error')).toHaveText(
      'Enter calories from 1 to 10,000.',
    )
    await expect(page.locator('#quick-calories')).toBeFocused()
    await page.locator('#quick-calories').fill('35000')
    await submit.click()
    await expect(page.locator('#quick-calories')).toHaveAttribute('aria-invalid', 'true')

    await page.locator('#quick-calories').fill('350')
    await page.locator('#quick-protein').fill('20')
    await submit.click()
    await expect(page.locator('.toast')).toContainText('Quick add added to lunch')
    await expect(page.locator('#quick-calories')).toHaveValue('')
    const journal = page.locator('.log-food__journal')
    await expect(journal).toContainText('Quick add')
    await expect(journal).toContainText('350 kcal')

    // The cleared form cannot log the same thing twice.
    await submit.click()
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.foodLog.v1')))
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({
      name: 'Quick add',
      source: 'manual',
      meal: 'lunch',
      servings: 1,
      nutrients: { calories: 350, protein: 20 },
    })

    // It counts on the Dashboard like any other food.
    await page.goto('/')
    await expect(page.getByRole('region', { name: "Today's meals" })).toContainText('Quick add')
    expect(errors).toEqual([])
  })
})

test.describe('Nutrition report', () => {
  test('averages count only logged days; chart, table and ranges agree', async ({
    page,
    errors,
    browserName,
  }) => {
    const today = campusToday()
    const food = (date, calories, protein) => ({
      id: `seed-${date}`,
      name: 'Seeded meal',
      date,
      meal: 'lunch',
      source: 'manual',
      servings: 1,
      serving: '1 plate',
      ingredients: '',
      nutrients: { calories, ...(protein !== undefined && { protein }) },
      createdAt: `${date}T12:00:00.000Z`,
    })
    const log = [
      food(addDays(today, -1), 1800, 60),
      food(addDays(today, -3), 2400),
      food(addDays(today, -40), 9999, 999), // outside both ranges
    ]
    await page.addInitScript((entries) => {
      if (!localStorage.getItem('cnp.foodLog.v1'))
        localStorage.setItem('cnp.foodLog.v1', JSON.stringify(entries))
    }, log)

    // Reached from the Dashboard.
    await page.goto('/')
    await page.getByRole('link', { name: 'See your 7- and 30-day trends' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Trends' })).toBeVisible()
    await expect(page.getByText('Food logged on 2 of the last 7 days')).toBeVisible()

    // (1,800 + 2,400) / 2 logged days; protein only where listed: 60 / 1 day.
    await expect(page.getByLabel('Calories overview')).toContainText('2,100')
    await expect(page.getByLabel('Protein overview')).toContainText('60')

    await page.getByText('Show each day as a table').click()
    const rows = page.locator('.trends__table tbody tr')
    await expect(rows).toHaveCount(7)
    await expect(rows.nth(1)).toContainText('1,800')
    await expect(rows.nth(0)).toContainText('—')

    // Hovering a day shows its amount.
    await page.locator('.calories-chart__bars li').nth(5).hover()
    await expect(page.locator('.calories-chart__tooltip')).toContainText('1,800 kcal')
    await page.locator('.calories-chart__bars li').nth(6).hover()
    await expect(page.locator('.calories-chart__tooltip')).toContainText('No food logged')

    // Chrome only, like the page checks in pages.spec.js: axe crashes Firefox's page
    // at this point of this test (not on the same page reached directly).
    if (browserName === 'chromium') {
      await settled(page)
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target)}`)).toEqual([])
    }

    // 30 days: the day 40 days ago still does not count.
    await page.getByRole('button', { name: 'Last 30 days' }).click()
    await expect(page).toHaveURL(/days=30/)
    await expect(page.getByText('Food logged on 2 of the last 30 days')).toBeVisible()
    await expect(rows).toHaveCount(30)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Last 30 days' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    // A day in the table opens it on the Dashboard (the reload closed the table).
    await page.getByText('Show each day as a table').click()
    await rows.nth(1).getByRole('link').click()
    await expect(page).toHaveURL(new RegExp(`/\\?date=${addDays(today, -1)}$`))

    // Fits a 320 px phone.
    await page.setViewportSize({ width: 320, height: 700 })
    await page.goto('/trends?days=30')
    await expect(page.locator('.calories-chart__bars li')).toHaveCount(30)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    expect(errors).toEqual([])
  })
})

test.describe('Saved meals and favorites', () => {
  const addBanana = async (page, meal) => {
    await page.goto(`/log?meal=${meal}`)
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await expect(page.locator('.toast')).toContainText(`added to ${meal}`)
  }
  const storedLog = (page) =>
    page.evaluate(() => JSON.parse(localStorage.getItem('cnp.foodLog.v1')))

  test('save a meal under a name, log it to another meal in one tap, undo', async ({
    page,
    errors,
  }) => {
    await addBanana(page, 'breakfast')
    await page.getByRole('button', { name: 'Save meal (Breakfast)' }).click()
    const name = page.getByLabel('Name this breakfast')
    await expect(name).toBeFocused()
    await expect(name).toHaveValue('Banana, raw')
    await name.fill('   ')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByText('Enter a name for this meal.')).toBeVisible()
    await name.fill('Usual breakfast')
    await name.press('Enter')
    await expect(page.locator('.toast')).toContainText('Saved "Usual breakfast" to your meals.')

    const saved = page.getByRole('region', { name: 'Saved meals and favorites' })
    await expect(saved).toContainText('Usual breakfast')
    await expect(saved).toContainText('1 food')

    // Kept after a reload, then logged to lunch with one tap.
    await page.goto('/log?meal=lunch')
    await saved.getByRole('button', { name: 'Log to Lunch (Usual breakfast)' }).click()
    await expect(page.locator('.toast')).toContainText('Usual breakfast logged to lunch.')
    expect((await storedLog(page)).map((entry) => entry.meal).sort()).toEqual([
      'breakfast',
      'lunch',
    ])

    await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
    await expect(page.locator('.toast')).toContainText('Usual breakfast taken out of your log.')
    expect((await storedLog(page)).map((entry) => entry.meal)).toEqual(['breakfast'])
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.savedFoods.v1')))
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({ kind: 'meal', name: 'Usual breakfast' })
    expect(stored[0].foods[0]).not.toHaveProperty('date')
    expect(errors).toEqual([])
  })

  test('star a food, find it in saved, remove it and undo', async ({ page, errors }) => {
    await addBanana(page, 'snacks')
    const star = page
      .getByRole('region', { name: 'Recent foods' })
      .getByRole('button', { name: 'Favorite (Banana, raw)' })
    await expect(star).toHaveAttribute('aria-pressed', 'false')
    await star.click()
    await expect(page.locator('.toast')).toContainText('Banana, raw added to favorites.')
    await expect(star).toHaveAttribute('aria-pressed', 'true')
    // The same food in the journal shows as starred too.
    await expect(
      page.locator('.log-food__journal').getByRole('button', { name: 'Favorite (Banana, raw)' }),
    ).toHaveAttribute('aria-pressed', 'true')

    const saved = page.getByRole('region', { name: 'Saved meals and favorites' })
    await saved.getByRole('button', { name: 'Remove (Banana, raw)' }).click()
    await expect(page.locator('.toast')).toContainText('removed from saved meals and favorites')
    await expect(saved).toHaveCount(0)
    await expect(star).toHaveAttribute('aria-pressed', 'false')
    await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
    await expect(page.locator('.toast')).toContainText('Banana, raw is saved again.')
    await expect(star).toHaveAttribute('aria-pressed', 'true')
    expect(errors).toEqual([])
  })
})

test.describe('Water', () => {
  test('cups per day on the Dashboard and Log Food, kept apart by day', async ({
    page,
    errors,
  }) => {
    const today = campusToday()
    const yesterday = addDays(today, -1)
    await page.goto('/')
    const water = page.getByRole('region', { name: 'Water' })
    const add = water.getByRole('button', { name: 'Add a cup of water' })
    const remove = water.getByRole('button', { name: 'Remove a cup of water' })
    await expect(water).toContainText('0 cups')
    await expect(remove).toBeDisabled()
    for (let cup = 0; cup < 3; cup += 1) await add.click()
    await remove.click()
    await expect(water).toContainText('2 cups')
    await expect(water).toContainText('480 ml')

    // Yesterday has its own count.
    await page.getByRole('button', { name: /^Previous day,/ }).click()
    await expect(water).toContainText('0 cups')
    await add.click()
    await expect(water).toContainText('1 cup')
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.water.v1')))).toEqual({
      [today]: 2,
      [yesterday]: 1,
    })

    // Log Food shows the same day's water, and changes it.
    await page.goto('/log')
    const journalWater = page.locator('.log-food__journal').getByRole('region', { name: 'Water' })
    await expect(journalWater).toContainText('2 cups')
    await journalWater.getByRole('button', { name: 'Add a cup of water' }).click()
    await page.goto('/')
    await expect(water).toContainText('3 cups')
    expect(errors).toEqual([])
  })
})

test.describe('Daily notes', () => {
  test('a note per day, saved on leaving the box or with Save', async ({ page, errors }) => {
    const today = campusToday()
    const yesterday = addDays(today, -1)
    await page.goto('/log')
    const note = page.getByLabel(/^Notes for this day/)
    const save = page.getByRole('button', { name: 'Save note' })
    await expect(save).toBeDisabled()
    await note.fill('Felt hungry after lunch')
    // Moving to another day saves first (the box loses focus).
    await page.getByRole('button', { name: /^Previous day,/ }).click()
    await expect(page.locator('#log-date')).toHaveValue(yesterday)
    await expect(note).toHaveValue('')
    await note.fill('  Gym day  ')
    await save.click()
    await expect(page.getByText('Note saved.')).toBeVisible()
    await expect(save).toBeDisabled()

    await page.getByRole('button', { name: 'Back to today' }).click()
    await expect(note).toHaveValue('Felt hungry after lunch')
    await page.reload()
    await expect(note).toHaveValue('Felt hungry after lunch')
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.notes.v1')))).toEqual({
      [today]: 'Felt hungry after lunch',
      [yesterday]: 'Gym day',
    })

    // Clearing a note removes it.
    await note.fill('')
    await save.click()
    await expect(page.getByText('Note removed.')).toBeVisible()
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.notes.v1')))).toEqual({
      [yesterday]: 'Gym day',
    })
    expect(errors).toEqual([])
  })
})

test.describe('Logging streaks', () => {
  const seed = async (page, daysBack) => {
    const today = campusToday()
    const entries = daysBack.map((back) => ({
      id: `seed-${back}`,
      name: 'Seeded meal',
      date: addDays(today, -back),
      meal: 'lunch',
      source: 'manual',
      servings: 1,
      serving: '1 plate',
      ingredients: '',
      nutrients: { calories: 500 },
    }))
    await page.addInitScript((data) => {
      localStorage.setItem('cnp.foodLog.v1', JSON.stringify(data))
    }, entries)
  }

  test('a run of logged days shows on today only', async ({ page, errors }) => {
    await seed(page, [0, 1, 2])
    await page.goto('/')
    const streak = page.locator('.dashboard__streak')
    await expect(streak).toHaveText('You have logged food 3 days in a row.')
    await page.getByRole('button', { name: /^Previous day,/ }).click()
    await expect(streak).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('logging again after a break gets a welcome; an ended run says nothing', async ({
    page,
    browser,
  }) => {
    await seed(page, [0, 4, 5, 6])
    await page.goto('/')
    await expect(page.locator('.dashboard__streak')).toHaveText(
      'Welcome back. It is good to see you here again.',
    )

    const other = await browser.newPage()
    await seed(other, [3, 4, 5])
    await other.goto('/')
    await expect(
      other.getByRole('heading', { level: 2, name: /^Good (morning|afternoon|evening)$/ }),
    ).toBeVisible()
    await expect(other.locator('.dashboard__streak')).toHaveCount(0)
    await other.close()
  })
})

test.describe('Weight log', () => {
  test('log weights in kg or lb, see the trend, undo a removal, and choose to update the profile', async ({
    page,
    errors,
  }) => {
    const today = campusToday()
    await page.goto('/profile')
    await page.getByRole('link', { name: 'Keep a weight log (optional)' }).click()
    await expect(page.getByRole('heading', { name: 'Weight log', level: 1 })).toBeVisible()
    await expect(page.getByText('No weights logged in the last 30 days.')).toBeVisible()

    const weight = page.getByLabel(/^Weight \(/)
    await page.getByRole('button', { name: 'Save weight' }).click()
    await expect(page.getByText('Enter a weight.')).toBeVisible()
    await weight.fill('500')
    await page.getByRole('button', { name: 'Save weight' }).click()
    await expect(page.getByText('Enter a weight from 30 to 300 kg.')).toBeVisible()

    await page.getByLabel('Day', { exact: true }).fill(addDays(today, -2))
    await weight.fill('71')
    await page.getByRole('button', { name: 'Save weight' }).click()
    await page.getByLabel('Day', { exact: true }).fill(today)
    await page
      .getByRole('group', { name: 'Weight unit' })
      .getByRole('button', { name: 'lb' })
      .click()
    await weight.fill('155')
    await page.getByRole('button', { name: 'Save weight' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Saved 155.0 lb' })).toBeVisible()
    await expect(page.getByRole('img', { name: /2 weights logged/ })).toBeVisible()
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.weight.v1')))).toEqual({
      unit: 'lb',
      days: { [addDays(today, -2)]: 71, [today]: 70.31 },
    })

    // Removing has an undo.
    await page.getByText('Show all 2 logged weights').click()
    await page
      .getByRole('button', { name: /^Remove \(/ })
      .first()
      .click()
    await expect(page.getByText(/^Show 1 logged weight/)).toBeVisible()
    // A weight logged before pressing Undo is kept too.
    await page.getByLabel('Day', { exact: true }).fill(addDays(today, -5))
    await weight.fill('160')
    await page.getByRole('button', { name: 'Save weight' }).click()
    await expect(page.getByText('Show all 2 logged weights')).toBeVisible()
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByText('Show all 3 logged weights')).toBeVisible()

    // Targets change only when the student chooses to update the profile.
    await expect(
      page.getByText('Your profile has no weight yet, so general targets apply.'),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Use 155.0 lb in my profile' }).click()
    await expect(
      page.getByText('Profile updated. Your daily targets now use 155.0 lb.'),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: /in my profile/ })).toHaveCount(0)
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.profile.v1')).weightKg),
    ).toBe(70.31)
    await expect(page.getByText('campus health services can help')).toBeVisible()
    expect(errors).toEqual([])
  })
})

test.describe('Activity', () => {
  test('log activity with an estimate or typed calories; never added to the target', async ({
    page,
    errors,
  }) => {
    await page.goto('/log')
    const activity = page.getByRole('region', { name: 'Activity' })
    await expect(activity.getByText('Add your weight to your profile or weight log')).toHaveCount(0)
    await activity.getByRole('button', { name: 'Add activity' }).click()
    await expect(page.locator('#exercise-activity')).toBeFocused()
    await expect(
      activity.getByText('Add your weight to your profile or weight log for an estimate.'),
    ).toBeVisible()
    await activity.getByRole('button', { name: 'Add activity' }).click()
    await expect(activity.getByText('Enter whole minutes from 1 to 600.')).toBeVisible()
    await expect(page.getByLabel('Minutes')).toBeFocused()
    await page.getByLabel('Minutes').fill('30')
    await activity.getByRole('button', { name: 'Add activity' }).click()
    // No weight known: minutes only.
    await expect(activity.getByText('Walking · 30 min')).toBeVisible()

    // With a weight, a blank calories field is estimated (3.5 MET x 70 kg x 0.5 h = 123).
    await page.evaluate(() =>
      localStorage.setItem('cnp.profile.v1', JSON.stringify({ weightKg: 70 })),
    )
    await page.reload()
    await activity.getByRole('button', { name: 'Add activity' }).click()
    await page.locator('#exercise-activity').selectOption('running')
    await page.getByLabel('Minutes').fill('30')
    await activity.getByRole('button', { name: 'Add activity' }).click()
    await expect(activity.getByText('Running · 30 min · about 343 kcal')).toBeVisible()

    await activity.getByRole('button', { name: 'Add activity' }).click()
    await page.locator('#exercise-activity').selectOption('other')
    await page.getByLabel('Activity name').fill('Climbing')
    await page.getByLabel('Minutes').fill('45')
    await page.getByLabel('Calories burned (optional)').fill('300')
    await activity.getByRole('button', { name: 'Add activity' }).click()
    await expect(activity.getByText('Climbing · 45 min · 300 kcal', { exact: true })).toBeVisible()
    await expect(activity.getByText('105 min · about 643 kcal burned')).toBeVisible()

    // Remove has an undo.
    await activity.getByRole('button', { name: 'Remove (Climbing)' }).click()
    await expect(activity.getByText('Climbing · 45 min · 300 kcal', { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(activity.getByText('Climbing · 45 min · 300 kcal', { exact: true })).toBeVisible()

    // The Dashboard shows it, and the calorie target is unchanged.
    await page.goto('/')
    await expect(
      page.getByText('Activity on this day: 105 min · about 643 kcal burned.'),
    ).toBeVisible()
    await expect(page.getByText(/not added to your daily target/).first()).toBeVisible()
    const target = await page.locator('.dashboard__stats').first().textContent()
    await page.evaluate(() => localStorage.removeItem('cnp.exercise.v1'))
    await page.reload()
    await expect(page.locator('.dashboard__stats').first()).toHaveText(target)
    expect(errors).toEqual([])
  })
})

test.describe('Barcode lookup', () => {
  test('a typed barcode fills in the manual form to check; unknown codes say so', async ({
    page,
    errors,
  }) => {
    // The server's Open Food Facts lookup is tested with a fake upstream; here the
    // browser's request is answered directly so no third party is contacted.
    await page.route('**/api/barcode/**', (route) => {
      const code = route.request().url().split('/').pop()
      if (code === '036000291452')
        return route.fulfill({
          json: {
            food: {
              barcode: code,
              name: 'Granola bar (Trail Co)',
              serving: '40 g',
              ingredients: 'Oats, honey, almonds',
              nutrients: { calories: 180, protein: 4, carbs: 26, fat: 7 },
              url: `https://world.openfoodfacts.org/product/${code}`,
            },
          },
        })
      return route.fulfill({
        status: 404,
        json: { message: 'No product with nutrition facts for this barcode.' },
      })
    })
    await page.goto('/log?source=manual&meal=snacks')
    const barcode = page.getByLabel('Barcode number')
    await barcode.fill('12345')
    await page.getByRole('button', { name: 'Look up' }).click()
    await expect(
      page.getByText('Check the number: barcodes have 8, 12, 13 or 14 digits.'),
    ).toBeVisible()
    await expect(barcode).toBeFocused()

    await barcode.fill('96385074')
    await page.getByRole('button', { name: 'Look up' }).click()
    await expect(
      page.getByText('No nutrition facts found for 96385074.', { exact: false }),
    ).toBeVisible()

    await barcode.fill('0 36000 29145 2')
    await page.getByRole('button', { name: 'Look up' }).click()
    await expect(page.getByText(/^Found Granola bar \(Trail Co\)/)).toBeVisible()
    await expect(page.getByLabel('Food name')).toBeFocused()
    await expect(page.getByLabel('Food name')).toHaveValue('Granola bar (Trail Co)')
    await expect(page.getByLabel('One serving is')).toHaveValue('40 g')
    await expect(page.locator('#food-calories')).toHaveValue('180')
    await expect(page.getByRole('link', { name: /View the product/ })).toHaveAttribute(
      'href',
      'https://world.openfoodfacts.org/product/036000291452',
    )
    // Nothing is logged until the student adds it.
    expect(await page.evaluate(() => localStorage.getItem('cnp.foodLog.v1'))).toBeNull()
    await page.locator('#food-calories').fill('200')
    await page
      .getByRole('button', { name: /^Add to/ })
      .last()
      .click()
    const log = await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.foodLog.v1')))
    expect(log).toHaveLength(1)
    expect(log[0]).toMatchObject({
      name: 'Granola bar (Trail Co)',
      source: 'manual',
      meal: 'snacks',
      nutrients: { calories: 200, protein: 4 },
    })
    // The browser logs the not-found lookup above; nothing else may fail.
    expect(errors.filter((error) => !error.includes('status of 404'))).toEqual([])
  })
})

test.describe('Your data and the profile', () => {
  test('download my data gives a JSON copy of this browser’s data', async ({ page, errors }) => {
    await page.addInitScript(() => {
      localStorage.setItem('cnp.water.v1', JSON.stringify({ '2026-12-07': 2 }))
      localStorage.setItem('cnp.notes.v1', JSON.stringify({ '2026-12-07': 'Hi' }))
    })
    await page.goto('/profile')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download my data' }).click()
    const file = await download
    expect(file.suggestedFilename()).toMatch(/^campus-nutrition-data-\d{4}-\d{2}-\d{2}\.json$/)
    const body = JSON.parse(
      await (await file.createReadStream()).toArray().then((c) => Buffer.concat(c).toString()),
    )
    expect(body).toMatchObject({
      owner: 'guest',
      data: { water: { '2026-12-07': 2 }, notes: { '2026-12-07': 'Hi' } },
    })
    await expect(page.getByText('Your data was downloaded as a JSON file.')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('a corrupted saved profile still opens, with blanks to fill in', async ({
    page,
    errors,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'cnp.profile.v1',
        JSON.stringify({ age: 'old', restrictions: { nuts: true }, goal: { x: 1 }, weightKg: 70 }),
      )
    })
    await page.goto('/profile')
    await expect(page.getByLabel('Age')).toHaveValue('')
    await page.goto('/')
    await expect(
      page.getByRole('heading', { level: 2, name: /^Good (morning|afternoon|evening)$/ }),
    ).toBeVisible()
    expect(errors).toEqual([])
  })

  test('signing in is optional: continue without an account', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('link', { name: 'Continue without an account' }).click()
    await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible()
  })
})

test.describe('Trends: water and activity', () => {
  test('the report sums water and activity for the range, without goals', async ({
    page,
    errors,
  }) => {
    const today = campusToday()
    await page.addInitScript(
      ({ today, earlier, old }) => {
        localStorage.setItem('cnp.water.v1', JSON.stringify({ [today]: 4, [earlier]: 3, [old]: 9 }))
        localStorage.setItem(
          'cnp.exercise.v1',
          JSON.stringify([
            { id: 'a', date: today, name: 'Walking', minutes: 30, calories: 120, estimated: true },
            { id: 'b', date: old, name: 'Running', minutes: 60, calories: 600, estimated: false },
          ]),
        )
      },
      { today, earlier: addDays(today, -2), old: addDays(today, -20) },
    )
    await page.goto('/trends')
    const panel = page.getByRole('region', { name: 'Water and activity' })
    await expect(panel).toContainText(
      'An average of 3.5 cups (840 ml) on the 2 days with water logged',
    )
    await expect(panel).toContainText('30 min · about 120 kcal burned on 1 day')
    await page.getByRole('button', { name: 'Last 30 days' }).click()
    await expect(panel).toContainText('An average of 5.3 cups')
    await expect(panel).toContainText('90 min · about 720 kcal burned over 2 days')
    expect(errors).toEqual([])
  })
})

test.describe('The day’s note on the Dashboard', () => {
  test('shows the note for the chosen day, with a link to edit it', async ({ page, errors }) => {
    const today = campusToday()
    await page.addInitScript((d) => {
      localStorage.setItem('cnp.notes.v1', JSON.stringify({ [d]: 'Felt great after the gym' }))
    }, today)
    await page.goto('/')
    await expect(page.getByText('Felt great after the gym')).toBeVisible()
    await page.getByRole('link', { name: 'Edit note' }).click()
    await expect(page.getByLabel(/Notes for this day/)).toHaveValue('Felt great after the gym')
    expect(errors).toEqual([])
  })
})

test.describe('Help and About', () => {
  test('the footer links to Help and About; the calculation and credits are there', async ({
    page,
    errors,
  }) => {
    await page.goto('/')
    await page
      .getByRole('navigation', { name: 'About this site' })
      .getByRole('link', { name: 'Help' })
      .click()
    await expect(page).toHaveURL(/\/help$/)
    await expect(
      page.getByRole('heading', { name: 'How your daily targets are calculated' }),
    ).toBeVisible()
    await page
      .getByRole('navigation', { name: 'About this site' })
      .getByRole('link', { name: 'About and credits' })
      .click()
    await expect(page.getByRole('heading', { name: 'Credits' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'USDA FoodData Central' })).toBeVisible()
    await expect(page.getByText(/University of the Pacific/)).toBeVisible()
    expect(errors).toEqual([])
  })
})

test.describe('Help from the profile targets', () => {
  test('the targets link opens Help, which describes sync when it is on', async ({
    page,
    errors,
  }) => {
    await page.addInitScript((profile) => {
      localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
    }, VALID_PROFILE)
    await page.goto('/profile')
    await page.getByRole('link', { name: 'How these are worked out' }).click()
    await expect(page).toHaveURL(/\/help$/)
    await expect(
      page.getByText('25% for keto or the lower-carb focus', { exact: false }),
    ).toBeVisible()
    // The e2e server has sync on, so Help uses the approved sync text.
    await expect(
      page.getByText('Your entries from the last 90 days are saved to your account', {
        exact: false,
      }),
    ).toBeVisible()
    expect(errors).toEqual([])
  })
})

test.describe('A full browser', () => {
  // Simulates a full browser: every write fails until the old plan is gone (or always).
  const fillStorage = (page, { clearable }) =>
    page.addInitScript((clearable) => {
      if (clearable) localStorage.setItem('cnp.plan.v1.date.2026-01-05', '{"id":"old"}')
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith('cnp.') && (!clearable || this.getItem('cnp.plan.v1.date.2026-01-05')))
          throw new DOMException('full', 'QuotaExceededError')
        return setItem.call(this, key, value)
      }
    }, clearable)

  test('old meal plans are cleared to make room, and the student is told', async ({
    page,
    errors,
  }) => {
    await fillStorage(page, { clearable: true })
    await page.goto('/')
    await page.getByRole('button', { name: 'Add a cup of water' }).first().click()
    await expect(
      page.getByText(/1 meal plan from more than two weeks ago was cleared/),
    ).toBeVisible()
    expect(
      await page.evaluate(() => localStorage.getItem('cnp.plan.v1.date.2026-01-05')),
    ).toBeNull()
    expect(
      await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('cnp.water.v1')))),
    ).toEqual([1])
    expect(errors).toEqual([])
  })

  test('with nothing to clear, the message says storage is full and how to keep a copy', async ({
    page,
  }) => {
    await fillStorage(page, { clearable: false })
    await page.goto('/')
    await page.getByRole('button', { name: 'Add a cup of water' }).first().click()
    await expect(page.getByText(/storage for this site is full/).first()).toBeVisible()
  })
})

test.describe('First visit: get started', () => {
  test('a new student picks a school, previews targets, and saves them', async ({
    page,
    errors,
  }) => {
    await page.goto('/')
    const card = page.getByRole('region', { name: 'Get started' })
    await expect(card).toBeVisible()
    await card.getByRole('button', { name: 'Show my dining hall' }).click()
    await expect(card.getByText('Choose your school from the list.')).toBeVisible()
    await card.getByLabel('Your school').selectOption({ label: 'UC Davis' })
    // The button does what it says: the school is saved and its menu opens.
    await card.getByRole('button', { name: 'Show my dining hall' }).click()
    await expect(page).toHaveURL(/\/dining$/)
    await expect(page.getByRole('button', { name: 'Change school' })).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('cnp.school.v1'))).toBe('uc-davis')
    await page.getByRole('link', { name: 'Today' }).click()
    await expect(card.getByText('Menus and meal plans now use UC Davis.')).toBeVisible()
    await expect(card.getByText('Your targets appear here as you answer.')).toBeVisible()
    await card.getByLabel('Age (years)').fill('19')
    await card.getByRole('radio', { name: 'Male', exact: true }).check()
    await card.getByLabel('Height (cm)').fill('180')
    await card.getByLabel('Weight (kg)').fill('75')
    await expect(
      card.getByText(/Your targets: about \d[\d,]* kcal and \d+ g protein a day\./),
    ).toBeVisible()
    await card.getByRole('button', { name: 'Save my targets' }).click()
    await expect(page.getByText('Saved. Your daily targets are now personalized.')).toBeVisible()
    await expect(card).toHaveCount(0)
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.profile.v1')))
    expect(saved).toMatchObject({ age: 19, sex: 'male', heightCm: 180, weightKg: 75 })
    expect(errors).toEqual([])
  })

  test('the profile step is optional and "Not now" hides the card for this visit', async ({
    page,
  }) => {
    await page.goto('/')
    const card = page.getByRole('region', { name: 'Get started' })
    await card.getByRole('button', { name: 'Save my targets' }).click()
    await expect(card.getByLabel('Age (years)')).toBeFocused()
    await card.getByRole('button', { name: 'Not now' }).click()
    await expect(card).toHaveCount(0)
    await expect(
      page.getByRole('heading', { level: 2, name: /^Good (morning|afternoon|evening)$/ }),
    ).toBeVisible()
  })
})

test.describe('Reviewing a past day on the Dashboard', () => {
  test('totals, meals and the Add links follow the chosen day', async ({ page, errors }) => {
    const today = campusToday()
    const yesterday = addDays(today, -1)
    await page.goto(`/log?meal=breakfast&date=${yesterday}`)
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await expect(page.locator('.toast')).toContainText('added to breakfast')

    await page.goto('/')
    await expect(page.getByRole('region', { name: "Today's meals" })).not.toContainText('Banana')
    const stats = page.locator('.dashboard__stats')
    const emptyTotals = await stats.innerText()
    await page.getByRole('button', { name: /^Previous day,/ }).click()
    await expect(page).toHaveURL(new RegExp(`date=${yesterday}`))
    const meals = page.getByRole('region', { name: /^Meals, / })
    await expect(meals).toContainText('Banana, raw')
    // Yesterday's totals include the banana; today's had nothing.
    await expect(stats).not.toHaveText(emptyTotals)

    // Add from a past day's meal opens Log Food on that day and meal.
    await meals.getByRole('link', { name: 'Add food to Breakfast' }).click()
    await expect(page.locator('#log-date')).toHaveValue(yesterday)
    await expect(page.getByRole('radio', { name: 'Breakfast' })).toBeChecked()

    await page.goto(`/?date=${yesterday}`)
    await page.getByRole('button', { name: 'Back to today' }).click()
    await expect(page.getByRole('region', { name: "Today's meals" })).toBeVisible()
    await expect(page).not.toHaveURL(/date=/)
    expect(errors).toEqual([])
  })
})

test.describe('Meal Plan actions', () => {
  // The browser lives at 7 AM tomorrow: for the test API (real clock) that day is
  // still fully ahead, so every meal is planned whatever time the tests run.
  async function openTodaysFullPlan(page) {
    await page.clock.setFixedTime(campusInstant(addDays(campusToday(), 1), '07:00'))
    await withProfile(page)
    await page.goto('/meal-plan')
    await expect(page.getByText('Menu-based plan')).toBeVisible()
  }

  test('a planned meal logs as planned in one tap, and Undo takes it back', async ({ page }) => {
    await openTodaysFullPlan(page)
    const breakfast = page.locator('.planner-meal').first()
    const planned = await breakfast
      .locator('.planner-meal__foods li')
      .evaluateAll((rows) =>
        rows.map(
          (row) =>
            `${row.querySelector('strong').textContent} × ${row.querySelector('select').value}`,
        ),
      )
    await breakfast.getByRole('button', { name: 'Log as planned' }).click()
    await expect(breakfast.getByRole('button', { name: 'Meal logged' })).toBeDisabled()
    // Logged: changing portions afterwards is no longer offered.
    await expect(breakfast.getByRole('button', { name: 'Log with changes' })).toHaveCount(0)
    const readLog = () => page.evaluate(() => JSON.parse(localStorage.getItem('cnp.foodLog.v1')))
    const stored = await readLog()
    // Exactly the planned foods at the planned servings.
    expect(stored.map((entry) => `${entry.name} × ${entry.servings}`).sort()).toEqual(
      planned.sort(),
    )
    expect(stored.every((entry) => entry.meal === 'breakfast')).toBe(true)

    const toast = page.locator('.toast')
    await expect(toast).toContainText('Breakfast added to your food log.')
    await toast.getByRole('button', { name: 'Undo' }).click()
    await expect(breakfast.getByRole('button', { name: 'Log as planned' })).toBeEnabled()
    expect(await readLog()).toEqual([])
  })

  test('a planned meal is reviewed and logged, and shows as logged', async ({ page }) => {
    await openTodaysFullPlan(page)
    const breakfast = page.locator('.planner-meal').first()
    await breakfast.getByRole('button', { name: 'Log with changes' }).click()
    await expect(
      breakfast.getByRole('heading', { name: 'What did you actually eat?' }),
    ).toBeVisible()
    await breakfast.getByRole('button', { name: 'Save eaten foods' }).click()
    await expect(breakfast.getByRole('button', { name: 'Meal logged' })).toBeDisabled()
    const readLog = () => page.evaluate(() => JSON.parse(localStorage.getItem('cnp.foodLog.v1')))
    const stored = await readLog()
    expect(stored.length).toBeGreaterThan(0)
    expect(stored.every((entry) => entry.meal === 'breakfast' && entry.date)).toBe(true)

    // Undo from the toast takes exactly those foods out again.
    const toast = page.locator('.toast')
    await expect(toast).toContainText('Breakfast added to your food log.')
    await toast.getByRole('button', { name: 'Undo' }).click()
    await expect(toast).toContainText('Breakfast removed from your food log.')
    await expect(breakfast.getByRole('button', { name: 'Log with changes' })).toBeEnabled()
    expect(await readLog()).toEqual([])
  })

  test('a meal can be swapped for another option or kept', async ({ page }) => {
    await openTodaysFullPlan(page)
    const meal = page.locator('.planner-meal').first()
    const before = await meal.locator('.planner-meal__foods, ul').first().textContent()
    await meal.getByRole('button', { name: 'Swap meal' }).click()
    await expect(meal.locator('.planner-meal__foods, ul').first()).not.toHaveText(before)
    const keep = meal.getByRole('button', { name: 'Keep this meal' })
    await keep.click()
    await expect(meal.getByRole('button', { name: 'Keeping this meal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    // A kept meal cannot be swapped.
    await expect(meal.getByRole('button', { name: 'Swap meal' })).toBeDisabled()
  })
})

test.describe('Whole app', () => {
  test('every page is reachable from the navigation and marked as current', async ({
    page,
    errors,
  }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Main' })
    const links = nav.getByRole('link')
    // The navigation appears once the account check has answered.
    await expect(links.first()).toBeVisible()
    const count = await links.count()
    // Five tabs in the daily order (docs/UX_PLAN.md, U1).
    expect(count).toBe(5)
    const hrefs = await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')))
    expect(hrefs).toEqual(['/', '/dining', '/log', '/meal-plan', '/profile'])
    for (let index = 0; index < count; index++) {
      const link = links.nth(index)
      await link.click()
      await expect(link).toHaveAttribute('aria-current', 'page')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('main')).toBeVisible()
    }
    expect(errors).toEqual([])
  })

  test('the colour theme applies everywhere and survives a reload', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel('Color theme').selectOption('dark')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.goto('/dining')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.reload()
    await expect(page.getByLabel('Color theme')).toHaveValue('dark')
    await page.getByLabel('Color theme').selectOption('light')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  })
})

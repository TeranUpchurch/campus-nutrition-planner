// Design refresh (2026-12-10): quick actions (Ctrl+K), the week at a glance on
// Today, and the phone font size that stops iPhone Safari zooming into fields.
import AxeBuilder from '@axe-core/playwright'
import { test, expect, addDays, campusToday, testMenu, VALID_PROFILE } from './fixtures.js'

test.describe('Quick actions', () => {
  test('Ctrl+K opens it; typing and Enter start logging lunch', async ({ page, errors }) => {
    await page.goto('/')
    await expect(page.locator('#page-title')).toHaveText('Today')
    await page.keyboard.press('Control+k')
    const box = page.getByRole('combobox', { name: 'Search pages and actions' })
    await expect(box).toBeFocused()
    await box.fill('lunch')
    await expect(page.getByRole('option', { name: 'Log lunch' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/log\?meal=lunch$/)
    await expect(page.getByRole('radio', { name: 'Lunch' })).toBeChecked()
    await expect(page.getByRole('dialog', { name: 'Quick actions' })).toBeHidden()
    expect(errors).toEqual([])
  })

  test('arrow keys move through the results; Escape closes and keeps the page', async ({
    page,
  }) => {
    await page.goto('/trends')
    await expect(page.locator('.navbar')).toBeVisible()
    await page.keyboard.press('/')
    const box = page.getByRole('combobox', { name: 'Search pages and actions' })
    await expect(box).toBeFocused()
    const options = page.getByRole('listbox', { name: 'Results' }).getByRole('option')
    await expect(options.first()).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowDown')
    await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
    await expect(box).toHaveAttribute(
      'aria-activedescendant',
      await options.nth(1).getAttribute('id'),
    )
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowUp')
    await expect(options.last()).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Quick actions' })).toBeHidden()
    await expect(page).toHaveURL(/\/trends$/)
  })

  test('"/" in a text field types a slash instead of opening it', async ({ page }) => {
    await page.goto('/log?source=manual')
    const name = page.getByLabel('Food name')
    await name.fill('Mac / cheese')
    await expect(name).toHaveValue('Mac / cheese')
    await expect(page.getByRole('dialog', { name: 'Quick actions' })).toBeHidden()
  })

  test('any typed text can become a food search on Log Food', async ({ page, errors }) => {
    await page.goto('/')
    await expect(page.locator('.navbar')).toBeVisible()
    await page.keyboard.press('Control+k')
    await page.getByRole('combobox', { name: 'Search pages and actions' }).fill('pizza')
    await page.getByRole('option', { name: 'Search foods for “pizza”' }).click()
    await expect(page).toHaveURL(/\/log\?source=common&q=pizza$/)
    await expect(page.getByLabel('Search common foods')).toHaveValue('pizza')
    expect(errors).toEqual([])
  })

  test('the laptop side bar has a Search button, and the box passes axe', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 860 })
    await page.goto('/')
    await page.getByRole('button', { name: /^Search/ }).click()
    await expect(page.getByRole('dialog', { name: 'Quick actions' })).toBeVisible()
    const results = await new AxeBuilder({ page })
      .include('.quick-actions')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect(results.violations).toEqual([])
  })

  test('it can switch the theme', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.navbar')).toBeVisible()
    await page.keyboard.press('Control+k')
    await page.getByRole('combobox', { name: 'Search pages and actions' }).fill('dark')
    await page.keyboard.press('Enter')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    expect(await page.evaluate(() => localStorage.getItem('cnp.theme.v1'))).toBe('dark')
  })
})

test('Today shows the week at a glance, averaged over days with food', async ({ page, errors }) => {
  const today = campusToday()
  // Monday of this week, so both seeded days fall in the card's week.
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7
  const monday = addDays(today, -weekday)
  const entry = (id, date, calories) => ({
    id,
    name: 'Seeded meal',
    date,
    meal: 'lunch',
    source: 'manual',
    servings: 1,
    serving: '1 plate',
    ingredients: '',
    nutrients: { calories },
  })
  const days = weekday === 0 ? [today] : [monday, today]
  const entries = days.map((date, index) => entry(`w${index}`, date, index ? 800 : 600))
  await page.addInitScript((data) => {
    localStorage.setItem('cnp.foodLog.v1', JSON.stringify(data))
  }, entries)
  await page.goto('/')
  const week = page.getByRole('region', { name: 'This week' })
  const average = days.length === 2 ? '700' : '600'
  await expect(week.locator('.week-glance__average')).toHaveText(`${average} kcal a day on average`)
  await expect(week.getByText(`${days.length} days logged`, { exact: false })).toBeVisible()
  await expect(week.locator('.week-glance__bar')).toHaveCount(days.length)
  // Screen readers get each day's number as text.
  await expect(week.locator('.sr-only')).toContainText('kcal')
  await week.getByRole('link', { name: /Trends/ }).click()
  await expect(page).toHaveURL(/\/trends$/)
  expect(errors).toEqual([])
})

test('phone fields use 16 px text, so iPhone Safari does not zoom in', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  for (const path of ['/profile', '/schedule', '/meal-plan']) {
    await page.goto(path)
    await expect(page.locator('#page-title')).toBeVisible()
    const small = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          'input:not([type=checkbox]):not([type=radio]), select, textarea',
        ),
      ]
        .filter((el) => el.getBoundingClientRect().width > 0)
        .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16)
        .map((el) => el.id || el.name || el.tagName),
    )
    expect(small, path).toEqual([])
  }
})

test('one tab highlight, and it moves to the page that opens', async ({ page }) => {
  await page.goto('/')
  const main = page.getByRole('navigation', { name: 'Main' })
  await expect(page.locator('.navbar__indicator')).toHaveCount(1)
  await expect(main.locator('.navbar__link--active .navbar__indicator')).toHaveCount(1)
  await main.getByRole('link', { name: 'Log Food' }).click()
  await expect(page).toHaveURL(/\/log$/)
  await expect(page.locator('.navbar__indicator')).toHaveCount(1)
  await expect(
    main.getByRole('link', { name: 'Log Food' }).locator('.navbar__indicator'),
  ).toHaveCount(1)
  // The highlight is decoration: the link's name is still only its label.
  await expect(main.getByRole('link', { name: 'Log Food', exact: true })).toHaveCount(1)
})

test('a closed dining station builds its foods only when opened', async ({ page, errors }) => {
  const menu = testMenu()
  const [breakfast] = menu.meals
  const [griddle] = breakfast.stations
  breakfast.stations = [1, 2, 3, 4, 5].map((n) => ({
    ...griddle,
    id: `s1-${n}`,
    name: `Station ${n}`,
  }))
  menu.meals = [breakfast]
  await page.route('**/api/dining/pacific*', (route) => route.fulfill({ json: menu }))
  await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
  await page.goto('/dining')
  const stations = page.locator('details.dining__station')
  await expect(stations).toHaveCount(5)
  // More than three stations: all closed, and no food cards built yet.
  await expect(page.locator('.dining-food')).toHaveCount(0)
  await stations.nth(2).locator('summary').click()
  const cards = stations.nth(2).locator('.dining-food')
  await expect(cards).toHaveCount(griddle.items.length)
  await expect(cards.first().getByRole('link', { name: /^Log / })).toBeVisible()
  // Searching opens every station that matches, with its foods.
  await page.getByLabel('Search foods or ingredients').fill(griddle.items[0].name)
  await expect(page.locator('.dining-food')).toHaveCount(5)
  expect(errors).toEqual([])
})

test('Log Food lists the first 40 dining foods, then all of them on request', async ({
  page,
  errors,
}) => {
  const menu = testMenu()
  const [breakfast] = menu.meals
  const [griddle] = breakfast.stations
  const items = Array.from({ length: 50 }, (_, n) => ({
    ...griddle.items[0],
    id: `food-${n}`,
    name: `Test food ${n + 1}`,
  }))
  breakfast.stations = [{ ...griddle, items }]
  menu.meals = [breakfast]
  await page.route('**/api/dining/pacific*', (route) => route.fulfill({ json: menu }))
  await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
  await page.goto('/log')
  await page.getByRole('button', { name: 'Dining hall' }).click()
  const rows = page.locator('.log-food__menu-item')
  await expect(rows).toHaveCount(40)
  await page.getByRole('button', { name: 'Show all 50 foods' }).click()
  await expect(rows).toHaveCount(50)
  // Searching starts again from the top, and the source is the school's own menu.
  await page.getByLabel('Search foods or ingredients').fill('Test food 5')
  await expect(rows).toHaveCount(2)
  await expect(page.getByText('come from University of the Pacific’s published menu')).toBeVisible()
  expect(errors).toEqual([])
})

test('Profile: a training choice sets protein per kg, saves, and the preview says so', async ({
  page,
  errors,
}) => {
  await page.addInitScript(
    (profile) => localStorage.setItem('cnp.profile.v1', JSON.stringify(profile)),
    VALID_PROFILE,
  )
  await page.goto('/profile')
  const preview = page.getByRole('region', { name: 'Your calculated daily goals' })
  // Moderately active, no specific training: 1.4 g/kg (60 kg -> 84 g).
  await expect(preview).toContainText('84 g · 1.4 g/kg')
  await page
    .locator('label.profile__field', { hasText: /^Training/ })
    .locator('select')
    .selectOption('strength')
  await expect(preview).toContainText('96 g · 1.6 g/kg')
  await expect(preview).toContainText('not medical advice')
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('cnp.profile.v1')).training))
    .toBe('strength')
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
  expect(errors).toEqual([])
})

test('Profile: your own calorie and macro targets are saved and used on Today', async ({
  page,
  errors,
}) => {
  // Seed once: later page loads must keep what the test saved.
  await page.addInitScript((profile) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
  }, VALID_PROFILE)
  await page.goto('/profile')
  const card = page.locator('details.profile__custom')
  // Closed until a student opens it, when none are set.
  await expect(card).not.toHaveAttribute('open')
  await card.locator('summary').click()
  const calories = page.getByLabel('Calories (kcal)')
  await expect(calories).toHaveAttribute('placeholder', /^Calculated: /)
  // Out of range: explained, linked to the field, and nothing saved.
  await calories.fill('900')
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(calories).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText(/doctor or registered dietitian/).first()).toBeVisible()
  await calories.fill('2500')
  await page.getByLabel('Protein (g)').fill('140')
  const preview = page.getByRole('region', { name: 'Your calculated daily goals' })
  await expect(preview).toContainText('2,500 kcal/day')
  await expect(preview).toContainText('your own target')
  await expect(preview.locator('.profile__preview-item', { hasText: 'Protein' })).toContainText(
    '140 g',
  )
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const saved = JSON.parse(localStorage.getItem('cnp.profile.v1'))
        return [saved.customCalories, saved.customProtein, saved.customFat]
      }),
    )
    .toEqual([2500, 140, null])
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
  // Today uses the saved targets.
  await page.goto('/')
  await expect(page.locator('main')).toContainText(/of\s*2,500\s*kcal/)
  await expect(page.locator('main')).toContainText(/of\s*140\s*g/)
  // Reopening Profile shows the card open with the values.
  await page.goto('/profile')
  await expect(card).toHaveAttribute('open')
  await expect(calories).toHaveValue('2500')
  expect(errors).toEqual([])
})

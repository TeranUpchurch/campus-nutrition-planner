import AxeBuilder from '@axe-core/playwright'
import {
  test,
  expect,
  testMenu,
  VALID_PROFILE,
  addDays,
  campusInstant,
  campusToday,
  mondayOnOrAfter,
  shortDate,
  settled,
} from './fixtures.js'

test.describe('Log Food', () => {
  test('logs a common food in three steps and keeps it after a reload', async ({
    page,
    errors,
  }) => {
    await page.goto('/log')
    // The meal is preselected from the time of day, so no meal choice is needed.
    await expect(
      page.getByRole('group', { name: 'Log to meal' }).getByRole('radio', { checked: true }),
    ).toHaveCount(1)
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await expect(
      page.getByText(/Banana, raw added to (breakfast|lunch|dinner|snacks)\./),
    ).toBeVisible()

    await page.reload()
    await expect(page.getByText('Banana, raw').first()).toBeVisible()
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.foodLog.v1')))
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({ name: 'Banana, raw', servings: 1 })
    expect(errors).toEqual([])
  })

  test('a recent food logs again in one tap, and the tap can be undone', async ({ page }) => {
    const logged = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('cnp.foodLog.v1') || '[]'))
    await page.goto('/log?meal=lunch')
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await expect(page.getByText('Banana, raw added to lunch.')).toBeVisible()
    await page.getByRole('radio', { name: 'Snacks' }).check()
    await page.getByRole('button', { name: 'Log to Snacks (Banana, raw)' }).click()
    await expect(page.getByText('Banana, raw added to snacks.')).toBeVisible()
    expect((await logged()).map((entry) => entry.meal).sort()).toEqual(['lunch', 'snacks'])
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByText('Banana, raw removed.')).toBeVisible()
    expect((await logged()).map((entry) => entry.meal)).toEqual(['lunch'])
    // "Change" still opens the review first.
    await page.getByRole('button', { name: 'Change servings, then log Banana, raw' }).click()
    await expect(page.locator('#food-servings')).toBeFocused()
  })

  test('rejects zero servings and moves focus to the field', async ({ page }) => {
    await page.goto('/log')
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    const servings = page.locator('#food-servings')
    await servings.fill('0')
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await expect(servings).toHaveAttribute('aria-invalid', 'true')
    await expect(servings).toBeFocused()
    expect(await page.evaluate(() => localStorage.getItem('cnp.foodLog.v1'))).toBeNull()
  })

  test('adding and removing a food can each be undone', async ({ page }) => {
    const logged = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('cnp.foodLog.v1') || '[]').map((entry) => entry.name),
      )
    const feedback = page.locator('.toast')
    await page.goto('/log')
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await expect(feedback).toContainText('Banana, raw added')
    await feedback.getByRole('button', { name: 'Undo' }).click()
    await expect(feedback).toContainText('Banana, raw removed.')
    await expect(feedback.getByRole('button', { name: 'Undo' })).toHaveCount(0)
    expect(await logged()).toEqual([])

    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await page.getByRole('button', { name: 'Remove Banana, raw' }).click()
    await expect(feedback).toContainText('Banana, raw removed.')
    expect(await logged()).toEqual([])
    await feedback.getByRole('button', { name: 'Undo' }).click()
    await expect(feedback).toContainText('Banana, raw restored.')
    expect(await logged()).toEqual(['Banana, raw'])

    // Editing: Undo puts the earlier servings back.
    const servings = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('cnp.foodLog.v1'))[0].servings)
    await page.getByRole('button', { name: 'Edit Banana, raw' }).click()
    await page.locator('#food-servings').fill('2')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(feedback).toContainText('Banana, raw updated')
    expect(await servings()).toBe(2)
    await feedback.getByRole('button', { name: 'Undo' }).click()
    await expect(feedback).toContainText('Change to Banana, raw undone.')
    expect(await servings()).toBe(1)
  })

  // Plan task U9: the message and Undo are in view wherever the change was made.
  test('the toast stays in view on a phone, pauses while used, and closes', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await page.clock.install()
    await page.goto('/log?meal=lunch')
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    const toast = page.locator('.toast')
    await expect(toast).toContainText('Banana, raw added to lunch.')
    await expect(toast).toBeInViewport({ ratio: 1 })
    // Not hidden behind the phone navigation bar.
    const toastBox = await toast.boundingBox()
    const navBox = await page.getByRole('navigation', { name: 'Main' }).boundingBox()
    expect(toastBox.y + toastBox.height).toBeLessThanOrEqual(navBox.y)

    // Removing from the journal far down the page: the toast is still in view.
    const remove = page.getByRole('button', { name: 'Remove Banana, raw' })
    await remove.scrollIntoViewIfNeeded()
    await remove.click()
    await expect(toast).toContainText('Banana, raw removed.')
    await expect(toast).toBeInViewport({ ratio: 1 })

    // Focus inside keeps it open; Undo keeps focus in the toast.
    await toast.getByRole('button', { name: 'Undo' }).focus()
    await page.clock.runFor(20_000)
    await expect(toast).toContainText('Banana, raw removed.')
    await toast.getByRole('button', { name: 'Undo' }).press('Enter')
    await expect(toast).toContainText('Banana, raw restored.')
    await expect(toast.getByRole('button', { name: 'Dismiss notification' })).toBeFocused()
    await toast.getByRole('button', { name: 'Dismiss notification' }).press('Enter')
    await expect(page.locator('.toast__message')).toHaveText('')
    await expect(page.locator('#main-content')).toBeFocused()

    // Left alone, a toast closes by itself; another page never shows it.
    await page.getByRole('button', { name: 'Remove Banana, raw' }).click()
    await expect(toast).toContainText('Banana, raw removed.')
    await page.mouse.move(0, 0)
    await page.locator('body').evaluate((body) => body.focus())
    await page.clock.runFor(9_000)
    await expect(page.locator('.toast__message')).toHaveText('')
    await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0)
  })

  for (const theme of ['light', 'dark']) {
    test(`an open toast has no detectable WCAG A/AA violations (${theme})`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('cnp.theme.v1', value), theme)
      await page.goto('/log?meal=lunch')
      await page.locator('#log-common-search').fill('banana')
      await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
      await page.getByRole('button', { name: 'Add to food log' }).click()
      await expect(page.locator('.toast')).toContainText('Banana, raw added to lunch.')
      await settled(page)
      const { violations } = await new AxeBuilder({ page })
        .include('.toast-region')
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze()
      expect(violations).toEqual([])
    })
  }

  test('a toast does not follow you to another page', async ({ page }) => {
    await page.goto('/log?meal=lunch')
    await page.locator('#log-common-search').fill('banana')
    await page.getByRole('button', { name: /^Select Banana, raw/ }).click()
    await page.getByRole('button', { name: 'Add to food log' }).click()
    await expect(page.locator('.toast')).toContainText('Banana, raw added to lunch.')
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: /Dashboard|Home|Today/ })
      .click()
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
    await expect(page.locator('.toast__message')).toHaveText('')
    await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0)
  })
})

test.describe('Profile', () => {
  test('a failed save focuses the first invalid field; a valid one is saved', async ({ page }) => {
    await page.goto('/profile')
    await page.getByRole('button', { name: 'Save profile' }).click()
    await expect(page.getByLabel('Age (years)')).toBeFocused()
    await expect(page.getByRole('status').filter({ hasText: 'Fix 4 fields' })).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)

    await page.getByLabel('Age (years)').fill('20')
    await page.getByRole('radio', { name: 'Female' }).check()
    await page.getByLabel('Height (cm)').fill('165')
    await page.getByLabel('Weight (kg)').fill('60')
    await page.getByRole('button', { name: 'Save profile' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Profile saved' })).toBeVisible()
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.profile.v1')))
    expect(saved).toMatchObject({ age: 20, sex: 'female', heightCm: 165, weightKg: 60 })
  })

  test('under 18 there is no weight-loss goal; "Prefer not to say" is saved', async ({ page }) => {
    await page.goto('/profile')
    const goals = page.getByRole('radiogroup', { name: 'Weight goal' })
    await expect(goals.getByRole('radio', { name: 'Lose weight' })).toBeVisible()
    await goals.getByRole('radio', { name: 'Lose weight' }).check()
    await page.getByLabel('Age (years)').fill('16')
    await expect(goals.getByRole('radio', { name: 'Lose weight' })).toHaveCount(0)
    await expect(goals.getByRole('radio', { name: 'Maintain weight' })).toBeChecked()
    await expect(page.getByText(/weight-loss targets are not offered/)).toBeVisible()
    await page.getByRole('radio', { name: 'Prefer not to say' }).check()
    await page.getByLabel('Height (cm)').fill('165')
    await page.getByLabel('Weight (kg)').fill('60')
    await page.getByRole('button', { name: 'Save profile' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Profile saved' })).toBeVisible()
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.profile.v1')))
    expect(saved).toMatchObject({ age: 16, sex: 'unspecified', goal: 'maintain' })
  })

  test('feet, inches and pounds are saved in cm and kg; Clear resets the units', async ({
    page,
  }) => {
    await page.goto('/profile')
    await page.getByLabel('Age (years)').fill('20')
    await page.getByRole('radio', { name: 'Female' }).check()
    await page
      .getByRole('group', { name: 'Height units' })
      .getByRole('button', { name: 'ft/in' })
      .click()
    await page.getByLabel('Height feet').fill('5')
    await page.getByLabel('Height inches').fill('9')
    const weightUnits = page.getByRole('group', { name: 'Weight units' })
    await weightUnits.getByRole('button', { name: 'lb' }).click()
    await page.getByLabel('Weight (lb)').fill('154')
    // Switching back shows the stored kg; switching to ft/in again keeps the cm.
    await weightUnits.getByRole('button', { name: 'kg' }).click()
    await expect(page.getByLabel('Weight (kg)')).toHaveValue('69.9')
    await page.getByRole('button', { name: 'Save profile' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Profile saved' })).toBeVisible()
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cnp.profile.v1')))
    expect(saved).toMatchObject({ heightCm: 175.3, weightKg: 69.9 })

    await page.getByRole('button', { name: 'Clear' }).click()
    await expect(page.getByLabel('Height (cm)')).toHaveValue('')
    await expect(page.getByLabel('Weight (kg)')).toHaveValue('')
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('cnp.profile.v1')))
    expect(await stored()).toBeNull()

    // One tap beside Save must not cost the profile.
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByLabel('Weight (kg)')).toHaveValue('69.9')
    expect(await stored()).toEqual(saved)
  })

  test('every dropdown shows an arrow, and long options stop before it', async ({ page }) => {
    for (const path of ['/profile', '/schedule']) {
      await page.goto(path)
      const selects = page.getByRole('main').getByRole('combobox')
      await expect(selects.first()).toBeVisible()
      for (const select of await selects.all()) {
        await expect(select).toHaveCSS('background-image', /linear-gradient/)
        await expect(select).toHaveCSS('padding-right', '38px')
      }
    }
  })
})

test.describe('Campus Dining', () => {
  test('opens on the next meal and shows the published menu', async ({ page, errors }) => {
    // 3:21 pm campus time: lunch (11-2) is over, dinner (5-8) is next.
    await page.clock.setFixedTime(new Date('2026-10-12T15:21:00-07:00'))
    await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
    await page.goto('/dining')
    await expect(page.getByRole('heading', { level: 4, name: /^Menu for / })).toBeVisible()
    const meals = page.getByRole('group', { name: 'Meal period' })
    await expect(meals.getByRole('button', { name: 'Dinner' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByText('Test salmon').first()).toBeVisible()
    await meals.getByRole('button', { name: 'All meals' }).click()
    await expect(page.getByText('Test oatmeal').first()).toBeVisible()
    await expect(page.getByText('Test grilled chicken').first()).toBeVisible()
    expect(errors).toEqual([])
  })

  test('a first visit reaches a menu in one tap, and the school is remembered', async ({
    page,
    errors,
  }) => {
    await page.clock.setFixedTime(new Date('2026-10-12T15:21:00-07:00'))
    await page.goto('/dining')
    await page.getByRole('button', { name: /University of the Pacific/ }).click()
    await expect(page.getByRole('heading', { level: 4, name: /^Menu for / })).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('cnp.school.v1'))).toBe('pacific')
    // Log Food preselects the same school.
    await page.goto('/log?source=dining')
    await expect(page.locator('#log-school')).toHaveValue('pacific')
    expect(errors).toEqual([])
  })

  test('a day without a menu says so, with nothing to filter', async ({ page, errors }) => {
    await page.clock.setFixedTime(new Date('2026-10-12T15:21:00-07:00'))
    await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
    await page.route('**/api/dining/pacific*', async (route) => {
      const menu = testMenu(new URL(route.request().url()).searchParams.get('date') || undefined)
      await route.fulfill({ json: { ...menu, meals: [] } })
    })
    await page.goto('/dining')
    await expect(
      page.getByRole('heading', { name: 'No menu published for this date' }),
    ).toBeVisible()
    await expect(page.getByRole('group', { name: 'Meal period' })).toHaveCount(0)
    await expect(page.getByRole('searchbox')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0)
    expect(errors).toEqual([])
  })
})

test.describe('Resilience', () => {
  test('an HTML reply from the dining API shows a message, not a blank app', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
    await page.route('**/api/dining/pacific*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><p>Waking</p>',
      }),
    )
    await page.goto('/dining')
    await expect(page.getByRole('button', { name: 'Try again' }).first()).toBeVisible()
    // Navigation still works after the failure.
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: /^Log( Food)?$/ }) // phones show the short label
      .click()
    await expect(page.getByRole('heading', { level: 1, name: 'Log Food' })).toBeVisible()
  })

  test('a failed account check shows a dismissible banner, and Try again recovers', async ({
    page,
  }) => {
    let healthy = false
    await page.route('**/api/auth/me', (route) =>
      healthy
        ? route.fulfill({ json: { user: null } })
        : route.fulfill({ status: 503, json: { message: 'Unavailable' } }),
    )
    await page.goto('/')
    const banner = page.locator('.account-banner')
    await expect(banner).toBeVisible()
    await banner.getByRole('button', { name: 'Dismiss' }).focus()
    await page.keyboard.press('Escape')
    await expect(banner).toBeHidden()

    await page.reload()
    await expect(banner).toBeVisible()
    healthy = true
    await banner.getByRole('button', { name: 'Try again' }).click()
    await expect(banner).toBeHidden()
  })

  test('a saved profile and plan inputs survive corrupted storage elsewhere', async ({ page }) => {
    await page.addInitScript((profile) => {
      localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
      localStorage.setItem('cnp.foodLog.v1', '{not json')
      localStorage.setItem('cnp.schedule.v1', '"oops"')
    }, VALID_PROFILE)
    for (const path of ['/', '/log', '/schedule', '/profile']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    }
    await expect(page.getByLabel('Age (years)')).toHaveValue('20')
  })
})

test.describe('Header', () => {
  test('on a phone the header actions fit one row and the theme can still be changed', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    await page.goto('/log')
    const actions = page.locator('.app__header-actions')
    await expect(actions).toBeVisible()
    // One row of 44-46 px buttons (two rows measured about 100 px before).
    expect((await actions.boundingBox()).height).toBeLessThan(60)
    await page.getByRole('combobox', { name: 'Color theme' }).selectOption('dark')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  })
})

test.describe('Dates and addresses', () => {
  test.use({ timezoneId: 'America/New_York' })

  test('a guest with no school logs on their own date, not Pacific time', async ({ page }) => {
    // 12:30 am in New York is still the previous evening in Los Angeles.
    await page.clock.setFixedTime(new Date('2026-12-06T05:30:00Z'))
    await page.goto('/log')
    await expect(page.locator('#log-date')).toHaveValue('2026-12-06')
  })

  test('a guest with no school gets the meal for their own time of day', async ({ page }) => {
    // 11:30 am in New York is 8:30 am in Los Angeles: lunch here, not breakfast.
    await page.clock.setFixedTime(new Date('2026-12-07T16:30:00Z'))
    await page.goto('/log')
    await expect(page.getByRole('radio', { name: 'Lunch', exact: true })).toBeChecked()
  })

  test('a saved school decides the date', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-06T05:30:00Z'))
    await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
    await page.goto('/log')
    await expect(page.locator('#log-date')).toHaveValue('2026-12-05')
  })

  test('a path typed in capitals opens the page and keeps the query', async ({ page }) => {
    await page.goto('/LOG/?source=manual')
    await expect(page).toHaveURL(/\/log\?source=manual$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Log Food' })).toBeVisible()
    await page.goto('/PROFILE')
    await expect(page).toHaveURL(/\/profile$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Your Profile' })).toBeVisible()
    await page.goto('/no-such-page')
    await expect(page.getByRole('heading', { level: 1, name: /not found/i })).toBeVisible()
  })
})

test.describe('Search and sharing', () => {
  test('each page has its own canonical address and share URL', async ({ page, request }) => {
    await page.goto('/dining')
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://campus-nutrition.netlify.app/dining',
    )
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      'https://campus-nutrition.netlify.app/dining',
    )
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      /^Campus Dining · /,
    )
    const sitemap = await request.get('/sitemap.xml')
    expect(sitemap.ok()).toBe(true)
    expect(await sitemap.text()).toContain('<loc>https://campus-nutrition.netlify.app/dining</loc>')
    expect((await request.get('/og-image.png')).headers()['content-type']).toBe('image/png')
  })
})

test('the Get started card has its field styles before the Profile page has ever loaded', async ({
  page,
}) => {
  // Blocks the Profile page's own files, as on a first visit before the idle
  // prefetch: Get started must bring the profile field styles itself.
  await page.route(/\/assets\/Profile-[^/]+\.(js|css)$/, (route) => route.abort())
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/')
  const weight = page.getByRole('spinbutton', { name: /Weight/ })
  await expect(weight).toBeVisible()
  const styles = await weight.evaluate((element) => ({
    field: getComputedStyle(element.parentElement).display,
    width: element.getBoundingClientRect().width,
    fieldWidth: element.parentElement.getBoundingClientRect().width,
  }))
  expect(styles.field).toBe('grid')
  expect(styles.width).toBeLessThanOrEqual(styles.fieldWidth)
})

test.describe('Large text', () => {
  // A 200% root size is what browser and phone "larger text" settings do (issue 77).
  for (const path of ['/', '/dining', '/log', '/meal-plan', '/schedule', '/profile', '/login']) {
    test(`${path} scales its text and still fits a phone at 200%`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 800 })
      await page.goto(path)
      const heading = page.getByRole('heading', { level: 1 })
      await expect(heading).toBeVisible()
      const before = await heading.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      const after = await heading.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
      expect(after).toBeGreaterThan(before * 1.5)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      // On failure, name the innermost elements past the right edge.
      const culprits = await page.evaluate(() => {
        const width = document.documentElement.clientWidth
        const wide = [...document.querySelectorAll('body *')].filter(
          (element) => element.getBoundingClientRect().right > width + 0.5,
        )
        return wide
          .filter((element) => !wide.some((other) => other !== element && element.contains(other)))
          .slice(0, 5)
          .map(
            (element) =>
              `${element.tagName.toLowerCase()}.${String(element.className).split(' ')[0]} ` +
              `[type=${element.getAttribute('type')} label=${element.getAttribute('aria-label') || element.getAttribute('aria-labelledby') || element.id}] ` +
              `in .${String(element.parentElement?.className).split(' ')[0]} ` +
              `(width ${Math.round(element.getBoundingClientRect().width)} of ${Math.round(element.parentElement?.getBoundingClientRect().width)}) ` +
              `{css width ${getComputedStyle(element).width} min ${getComputedStyle(element).minWidth} max ${getComputedStyle(element).maxWidth} ` +
              `box ${getComputedStyle(element).boxSizing} display ${getComputedStyle(element).display}; ` +
              `parent columns ${element.parentElement ? getComputedStyle(element.parentElement).gridTemplateColumns : ''}} ` +
              `"${(element.textContent || element.getAttribute('aria-label') || '').trim().slice(0, 30)}" ` +
              `right ${Math.round(element.getBoundingClientRect().right)}`,
          )
      })
      expect(overflow, `Past the edge: ${culprits.join('; ')}`).toBeLessThanOrEqual(0)
    })
  }
})

test.describe('Long dining menus', () => {
  async function openLongMenu(page) {
    await page.clock.setFixedTime(new Date('2026-10-12T15:21:00-07:00'))
    await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
    await page.route('**/api/dining/pacific*', async (route) => {
      const menu = testMenu(new URL(route.request().url()).searchParams.get('date') || undefined)
      const [template] = menu.meals[2].stations[0].items
      menu.meals[2].stations = ['Desserts', 'Bakery', 'Grill', 'Salad bar', 'Pizza', 'Soup'].map(
        (name, s) => ({
          id: `x${s}`,
          name,
          note: '',
          price: '',
          items: [0, 1, 2, 3].map((n) => ({ ...template, id: `x${s}-${n}`, name: `${name} ${n}` })),
        }),
      )
      await route.fulfill({ json: menu })
    })
    await page.setViewportSize({ width: 375, height: 800 })
    await page.goto('/dining')
    const grill = page
      .locator('details.dining__station')
      .filter({ has: page.locator('h5', { hasText: /^Grill$/ }) })
    await expect(grill.locator(':scope > summary')).toContainText('4 items')
    return grill
  }

  test('stations start collapsed with counts and pass axe', async ({ page, browserName }) => {
    const grill = await openLongMenu(page)
    await expect(grill).not.toHaveAttribute('open')
    await expect(page.getByRole('heading', { name: 'Grill 0' })).toBeHidden()
    // Chrome only: Playwright's Firefox now crashes ("Page crashed") during this
    // axe scan itself, as it does on the password forms (AGENT_NOTES issue 96).
    if (browserName === 'chromium') {
      await settled(page)
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze()
      expect(violations.map((violation) => violation.id)).toEqual([])
    }
  })

  test('a station opens on tap, and a search opens the matching ones', async ({ page, errors }) => {
    const grill = await openLongMenu(page)
    await grill.locator(':scope > summary').click()
    await expect(page.getByRole('heading', { name: 'Grill 0' })).toBeVisible()
    await page.getByLabel('Search foods or ingredients').fill('Soup 2')
    await expect(page.getByRole('heading', { name: 'Soup 2' })).toBeVisible()
    expect(errors).toEqual([])
  })
})

test.describe('Planning requests', () => {
  test('the Dashboard plans nothing; Meal Plan plans only the day on screen', async ({ page }) => {
    // Wednesday: before R6, every remaining day of the week was planned automatically.
    await page.clock.setFixedTime(new Date('2026-12-09T09:00:00-08:00'))
    await page.addInitScript((profile) => {
      localStorage.setItem('cnp.school.v1', 'pacific')
      localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
    }, VALID_PROFILE)
    const planned = []
    await page.route('**/api/plans/generate', async (route) => {
      planned.push(route.request().postDataJSON().date)
      await route.fulfill({ status: 503, json: { message: 'Planning is busy. Try again soon.' } })
    })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForTimeout(1500)
    expect(planned).toEqual([])
    await page
      .getByRole('link', { name: /meal plan/i })
      .first()
      .click()
    await expect(page.locator('.planner__error')).toBeVisible()
    await page.waitForTimeout(1500)
    expect(planned).toEqual(['2026-12-09'])
  })

  test("a plan links to its own school's official menu", async ({ page }) => {
    await page.clock.setFixedTime(campusInstant(addDays(campusToday(), 1), '09:00'))
    await page.addInitScript((profile) => {
      localStorage.setItem('cnp.school.v1', 'pacific')
      localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
    }, VALID_PROFILE)
    await page.goto('/meal-plan')
    // Before 2026-12-07 this link had no href on every school.
    await expect(page.getByRole('link', { name: 'Official dining menu ↗' })).toHaveAttribute(
      'href',
      /^https:\/\/pacific\./,
    )
  })

  test('late at night, an empty today offers to plan tomorrow', async ({ page, errors }) => {
    const today = campusToday()
    await page.clock.setFixedTime(campusInstant(today, '23:00'))
    await page.addInitScript((profile) => {
      localStorage.setItem('cnp.school.v1', 'pacific')
      localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
    }, VALID_PROFILE)
    // The test server keeps the real clock, so empty today's plan as it would be at 11 PM.
    const planned = []
    await page.route('**/api/plans/generate', async (route) => {
      const { date } = route.request().postDataJSON()
      planned.push(date)
      const response = await route.fetch()
      const body = await response.json()
      if (date === today) body.plan.meals = []
      await route.fulfill({ response, json: body })
    })
    await page.goto('/meal-plan')
    await expect(page.getByText('Nothing left to plan for today.')).toBeVisible()
    await page.getByRole('button', { name: 'Plan tomorrow' }).click()
    await expect(page.getByRole('button', { name: '← Back to week' })).toBeVisible()
    await expect.poll(() => planned).toContain(addDays(today, 1))
    await expect(page.getByText('Nothing left to plan for today.')).toHaveCount(0)
    expect(errors).toEqual([])
    await page.unrouteAll({ behavior: 'ignoreErrors' })
  })

  test('on a Saturday the week view shows the next 7 days, not past ones', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-12T09:00:00-08:00'))
    await page.addInitScript((profile) => {
      localStorage.setItem('cnp.school.v1', 'pacific')
      localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
    }, VALID_PROFILE)
    const planned = []
    await page.route('**/api/plans/generate', async (route) => {
      planned.push(route.request().postDataJSON().date)
      await route.fulfill({ status: 503, json: { message: 'Planning is busy. Try again soon.' } })
    })
    await page.goto('/meal-plan')
    await page.getByRole('button', { name: 'Next 7 days' }).click()
    const days = page.locator('.planner-week > .planner-week__day h3')
    await expect(days).toHaveCount(7)
    await expect(days.first()).toContainText('Today')
    await expect(page.getByText('Earlier this week')).toHaveCount(0)
    planned.length = 0
    await page.getByRole('button', { name: 'Plan all 7 days' }).click()
    await expect.poll(() => planned.length).toBeGreaterThanOrEqual(7)
    expect([...new Set(planned)].sort()).toEqual([
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
    ])
  })

  // Found 2026-12-07 (issue 99): a plan that came back not matching the request
  // (for example from a newer server after a deploy) was requested again at once,
  // over and over, until the rate limit stopped it.
  test('a plan that does not match the request is not requested again in a loop', async ({
    page,
  }) => {
    await page.clock.setFixedTime(campusInstant(addDays(campusToday(), 1), '09:00'))
    await page.addInitScript((profile) => {
      localStorage.setItem('cnp.school.v1', 'pacific')
      localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
    }, VALID_PROFILE)
    let requests = 0
    await page.route('**/api/plans/generate', async (route) => {
      requests++
      const response = await route.fetch()
      const body = await response.json()
      body.plan.contextKey = 'computed-differently-by-another-version'
      await route.fulfill({ response, json: body })
    })
    await page.goto('/meal-plan')
    await expect(page.getByText('The saved plan needs an update.')).toBeVisible()
    await page.waitForTimeout(3000)
    expect(requests).toBe(1)
    await page.unrouteAll({ behavior: 'ignoreErrors' })
  })

  test('a plan saved earlier this week stays under "Earlier this week"', async ({ page }) => {
    // Plan dates must not be in the past for the test API's real clock.
    const monday = mondayOnOrAfter(campusToday())
    await page.clock.setFixedTime(campusInstant(monday, '09:00'))
    await page.addInitScript((profile) => {
      localStorage.setItem('cnp.school.v1', 'pacific')
      localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
    }, VALID_PROFILE)
    await page.goto('/meal-plan')
    await expect(page.getByText('Menu-based plan')).toBeVisible()
    // Two days later, Monday is in the past.
    await page.clock.setFixedTime(campusInstant(addDays(monday, 2), '09:00'))
    await page.reload()
    await page.getByRole('button', { name: 'Next 7 days' }).click()
    await expect(page.locator('.planner-week > .planner-week__day')).toHaveCount(7)
    const earlier = page.locator('.planner-week__earlier')
    await expect(earlier.locator(':scope > summary')).toHaveText('Earlier this week (1)')
    const mondayHeading = earlier.getByRole('heading', { name: new RegExp(shortDate(monday)) })
    await expect(mondayHeading).toBeHidden()
    await earlier.locator(':scope > summary').click()
    await expect(mondayHeading).toBeVisible()
    await expect(earlier.getByRole('button', { name: 'View day' })).toHaveCount(0)
  })
})

test.describe('Performance and privacy of the first load', () => {
  test('the font is self-hosted and the page makes no request to another site', async ({
    page,
  }) => {
    const outside = []
    page.on('request', (request) => {
      if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(request.url())) outside.push(request.url())
    })
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    const families = await page.evaluate(() =>
      [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family),
    )
    expect(families.some((family) => family.includes('Plus Jakarta Sans'))).toBe(true)
    expect(outside).toEqual([])
  })
})

test.describe('After a deploy (stale page files)', () => {
  // The Trends page's code file stands in for a file the new build removed.
  const isTrendsChunk = (url) => /\/assets\/Trends-[^/]+\.js$/.test(url)
  /** Serves the app's own check for a new build a start page from a "new" build. */
  async function serveNewBuild(page) {
    await page.route(
      (url) => url.pathname === '/',
      async (route) => {
        if (route.request().resourceType() === 'document') return route.continue()
        const response = await route.fetch()
        const html = (await response.text()).replace(/index-[\w-]+\.js/, 'index-NEWBUILD.js')
        return route.fulfill({ response, body: html })
      },
    )
  }
  function countDocuments(page) {
    const count = { documents: 0 }
    page.on('request', (request) => {
      if (request.resourceType() === 'document') count.documents++
    })
    return count
  }

  test('opening a page whose file is gone after a deploy reloads once and then works', async ({
    page,
  }) => {
    const count = countDocuments(page)
    await serveNewBuild(page)
    await page.route(isTrendsChunk, (route) =>
      count.documents < 2 ? route.abort() : route.continue(),
    )
    await page.goto('/')
    await page.getByRole('heading', { level: 1, name: 'Today' }).waitFor()
    await page
      .getByRole('link', { name: /trends/i })
      .first()
      .click()
    // The header's title changes at once; the reload comes after the failed
    // download, so wait for it rather than checking straight away.
    await expect.poll(() => count.documents).toBe(2)
    await expect(page.getByRole('heading', { level: 1, name: /Trends/ })).toBeVisible()
    await expect(page.getByText('Food logged on')).toBeVisible()
    await expect(page).toHaveURL(/\/trends$/)
  })

  test('without a new build, a failed page file shows the error screen and never reloads', async ({
    page,
  }) => {
    const count = countDocuments(page)
    await page.route(isTrendsChunk, (route) => route.abort())
    await page.goto('/')
    await page.getByRole('heading', { level: 1, name: 'Today' }).waitFor()
    await page
      .getByRole('link', { name: /trends/i })
      .first()
      .click()
    await expect(page.getByText('Something went wrong on this screen')).toBeVisible()
    expect(count.documents).toBe(1)
  })

  test('a file that stays missing after the reload shows the error screen, no loop', async ({
    page,
  }) => {
    const count = countDocuments(page)
    await serveNewBuild(page)
    await page.route(isTrendsChunk, (route) => route.abort())
    await page.goto('/')
    await page.getByRole('heading', { level: 1, name: 'Today' }).waitFor()
    await page
      .getByRole('link', { name: /trends/i })
      .first()
      .click()
    await expect(page.getByText('Something went wrong on this screen')).toBeVisible()
    expect(count.documents).toBe(2)
  })
})

test('choosing a school card keeps focus on the page: it moves to the dining hall', async ({
  page,
}) => {
  await page.goto('/dining')
  await page.getByRole('button', { name: /UCLA/ }).first().focus()
  await page.keyboard.press('Enter')
  const hall = page.getByRole('heading', { level: 3, name: 'De Neve Dining' })
  await expect(hall).toBeFocused()
  await expect(page.locator('.skip-link')).not.toBeFocused()
})

test('on a first visit, the Meal Plan shows a setup checklist right under the button', async ({
  page,
}) => {
  await page.goto('/meal-plan')
  // Before there is a plan, the button says what it does (docs/UX_PLAN.md, U10).
  const refresh = page.getByRole('button', { name: 'Make my plan' })
  await expect(refresh).toBeDisabled()
  await expect(refresh).toHaveAccessibleDescription(
    'To make a plan, choose your dining hall and add your targets.',
  )
  const setup = page.getByRole('region', { name: 'Before your plan' })
  await expect(setup.getByRole('link', { name: 'Choose: Your dining hall' })).toBeVisible()
  await expect(setup.getByRole('link', { name: 'Add: Your targets' })).toBeVisible()
  await expect(setup.getByRole('link', { name: 'Add: Your classes (optional)' })).toBeVisible()
  // The reason is above the planner settings, so it shows without scrolling on a phone.
  const reason = page.locator('#planner-not-ready')
  const settings = page.getByText('Meal timing')
  const [reasonBox, settingsBox] = [await reason.boundingBox(), await settings.boundingBox()]
  expect(reasonBox.y).toBeLessThan(settingsBox.y)
})

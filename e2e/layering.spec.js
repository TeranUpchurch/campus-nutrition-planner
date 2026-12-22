// Layering and keyboard focus on a phone, from a full QA sweep of every control
// (2026-12-14): popups open on top and on screen, and the focused control is
// always visible, never under the fixed tab bar or Profile's sticky Save bar.
import { test, expect, VALID_PROFILE, addDays, campusInstant, campusToday } from './fixtures.js'

test.use({ viewport: { width: 320, height: 640 } })

/** What covers `locator` at sample points inside its visible part (empty: on top). */
const coveredBy = (locator) =>
  locator.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    const found = new Set()
    for (let y = Math.max(rect.top, 0) + 4; y < Math.min(rect.bottom, innerHeight) - 2; y += 12)
      for (const x of [rect.left + 8, (rect.left + rect.right) / 2, rect.right - 8]) {
        const top = document.elementFromPoint(x, y)
        if (top && !element.contains(top)) found.add(String(top.className).split(' ')[0])
      }
    return [...found]
  })

test('the school list opens on top, on screen, and scrolls to the chosen school', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
  await page.goto('/dining')
  await page.getByRole('button', { name: 'Change school' }).click()
  const input = page.getByRole('combobox', { name: 'Your school' })
  await input.click()
  const list = page.getByRole('listbox', { name: 'Schools' })
  await expect(list).toBeVisible()
  // The whole list fits on screen above the tab bar, and nothing paints over it.
  const nav = await page.getByRole('navigation', { name: 'Main' }).boundingBox()
  const box = await list.boundingBox()
  expect(box.y + box.height).toBeLessThanOrEqual(nav.y)
  expect(await coveredBy(list)).toEqual([])
  // The last school is reached by scrolling the list, and the keyboard keeps the
  // active option in view.
  await input.press('ArrowUp')
  const last = list.getByRole('option').last()
  await expect(last).toHaveAttribute('aria-selected', 'true')
  await expect(last).toBeInViewport()
  expect(await coveredBy(last)).toEqual([])
  await last.click()
  await expect(list).toBeHidden()
})

// Every other test runs with reduced motion (playwright.config.js), which switches
// the entrance animations off. An animation that keeps holding its last frame also
// keeps its block in a layer of its own, and a list opened inside that block then
// opens behind the next one, for everyone who has motion on.
for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
])
  test(`with motion on, lists and menus open on top at ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.addInitScript((profile) => {
      localStorage.setItem('cnp.school.v1', 'pacific')
      localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
    }, VALID_PROFILE)
    const settled = () =>
      page.waitForFunction(() =>
        document.getAnimations().every((animation) => animation.playState === 'finished'),
      )

    await page.goto('/dining')
    await page.getByRole('button', { name: 'Change school' }).click()
    await page.getByRole('combobox', { name: 'Your school' }).click()
    const list = page.getByRole('listbox', { name: 'Schools' })
    await expect(list).toBeVisible()
    await settled()
    expect(await coveredBy(list)).toEqual([])

    await page.goto('/meal-plan')
    await page.getByRole('button', { name: 'Next 7 days' }).click()
    await page.getByRole('button', { name: 'Schedule', exact: true }).click()
    await page.getByText('Settings and notes').click()
    const menu = page.locator('.week-schedule__options-content')
    await expect(menu).toBeVisible()
    await settled()
    expect(await coveredBy(menu)).toEqual([])
  })

test('the focused control is never hidden under the tab bar or the Save bar', async ({ page }) => {
  // It tabs through five pages: about 25 s alone, longer next to other workers.
  test.setTimeout(90_000)
  await page.clock.setFixedTime(campusInstant(addDays(campusToday(), 1), '12:30'))
  await page.addInitScript((profile) => {
    localStorage.setItem('cnp.school.v1', 'pacific')
    localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
  }, VALID_PROFILE)
  for (const path of ['/', '/dining', '/log', '/profile', '/schedule']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    const hidden = new Set()
    for (let step = 0; step < 50; step += 1) {
      await page.keyboard.press('Tab')
      const covered = await page.evaluate(async () => {
        // Scrolling to the focused control is smooth: wait until it stops (timers,
        // not animation frames, which a busy headless browser can hold back).
        for (let last = -1, tries = 0; scrollY !== last && tries < 20; tries += 1) {
          last = scrollY
          await new Promise((resolve) => setTimeout(resolve, 50))
        }
        const element = document.activeElement
        const rect = element.getBoundingClientRect()
        if (!rect.width || !rect.height || element === document.body) return null
        const x = Math.min(Math.max(rect.left + rect.width / 2, 1), innerWidth - 1)
        const y = Math.min(Math.max(rect.top + rect.height / 2, 1), innerHeight - 1)
        const top = document.elementFromPoint(x, y)
        if (!top || element.contains(top) || top.contains(element)) return null
        // A control inside a fixed bar is the bar itself, not hidden by it.
        if (top.closest('nav, .profile__actions') === element.closest('nav, .profile__actions'))
          return null
        return `${element.getAttribute('aria-label') || element.id || element.textContent.trim().slice(0, 30)} under ${String(top.className).split(' ')[0]}`
      })
      if (covered) hidden.add(covered)
    }
    expect([...hidden], `${path}: focused controls hidden`).toEqual([])
  }
})

test('date and time fields show a focus ring', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.goto('/')
  // Today's date field is invisible over the day's name: the name shows the ring.
  await page.locator('#dashboard-date').focus()
  const shown = page.locator('.day-nav__shown')
  await expect(shown).toHaveCSS('outline-style', 'solid')
  await page.goto('/schedule')
  await page.locator('#schedule-startTime').focus()
  await expect(page.locator('#schedule-startTime')).toHaveCSS('outline-style', 'solid')
})

test('the weekly schedule settings menu closes with Escape or a tap outside', async ({ page }) => {
  await page.addInitScript((profile) => {
    localStorage.setItem('cnp.school.v1', 'pacific')
    localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
  }, VALID_PROFILE)
  await page.goto('/meal-plan')
  await page.getByRole('button', { name: 'Next 7 days' }).click()
  await page.getByRole('button', { name: 'Schedule', exact: true }).click()
  const summary = page.getByText('Settings and notes')
  const menu = page.locator('.week-schedule__options-content')
  // It opens over the schedule, on screen.
  await summary.click()
  await expect(menu).toBeVisible()
  expect(await coveredBy(menu)).toEqual([])
  // Escape closes it and puts focus back on its toggle, like any menu.
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(summary).toBeFocused()
  // A tap elsewhere closes it too; a tap inside leaves it open.
  await summary.click()
  await menu.getByRole('heading').first().click()
  await expect(menu).toBeVisible()
  await page.getByRole('heading', { level: 1 }).click()
  await expect(menu).toBeHidden()
})

test('the skip link appears on top when tabbed to and moves focus to the page', async ({
  page,
}) => {
  await page.goto('/dining')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  expect(await coveredBy(skip)).toEqual([])
  await page.keyboard.press('Enter')
  await expect(page.locator('#main-content')).toBeFocused()
})

test('the app’s name shows in the phone header, whole and clear of the buttons', async ({
  page,
}) => {
  await page.addInitScript(
    (profile) => localStorage.setItem('cnp.profile.v1', JSON.stringify(profile)),
    VALID_PROFILE,
  )
  const name = page.locator('.app__brand-name')
  const check = async () => {
    await expect(name).toBeVisible()
    const fit = await name.evaluate((element) => ({
      whole: element.scrollWidth <= element.clientWidth,
      gap:
        document.querySelector('.app__header-actions').getBoundingClientRect().left -
        element.getBoundingClientRect().right,
    }))
    expect(fit.whole).toBe(true)
    expect(fit.gap).toBeGreaterThanOrEqual(0)
  }
  for (const width of [320, 375, 430]) {
    await page.setViewportSize({ width, height: 640 })
    await page.goto('/')
    await check()
  }
  // Signed in, the header has more buttons; a 375 px phone still fits the name.
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { user: { id: 'u1', name: 'Alexandra Chen', email: 'a@example.com' } } }),
  )
  await page.route('**/api/sync/status', (route) => route.fulfill({ json: { enabled: false } }))
  await page.setViewportSize({ width: 375, height: 640 })
  await page.goto('/')
  await expect(page.locator('.account-control__name')).toBeAttached()
  await check()
})

test('the phone tab bar can blur the page behind it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/profile')
  const nav = page.locator('.navbar__nav')
  await expect(nav).toBeVisible()
  // Any of these on a parent cuts the blur off from the page (filter-effects-2,
  // "backdrop root"), and the text behind clashes with the tab labels.
  const cutOff = await nav.evaluate((el) => {
    const found = []
    // <html> always has the browser's own name, "root"; it is the page itself.
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const s = getComputedStyle(p)
      if ((s.viewTransitionName ?? 'none') !== 'none') found.push('view-transition-name')
      if (s.filter !== 'none' || s.opacity !== '1' || s.backdropFilter !== 'none')
        found.push(`${p.className}: filter or opacity`)
    }
    return found
  })
  expect(cutOff).toEqual([])
})

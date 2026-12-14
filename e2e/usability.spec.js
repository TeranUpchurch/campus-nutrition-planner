// An automated stand-in for the student usability round (docs/USABILITY_TEST.md):
// a first-time student on a phone does the kit's tasks, finding everything by
// what is on screen (visible labels, not test ids), and each task must fit a tap
// budget. It cannot tell what confuses a real person; it keeps the paths short
// and catches a path that breaks or grows.
import { test, expect, addDays, campusInstant, campusToday } from './fixtures.js'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

/** Counts taps and fields filled for one task, and checks its budget. */
function taskCounter(page) {
  let taps = 0
  return {
    tap: async (locator) => {
      taps += 1
      await locator.click()
    },
    fill: async (locator, value) => {
      taps += 1
      await locator.fill(value)
    },
    choose: async (locator, value) => {
      taps += 1
      await locator.selectOption(value)
    },
    done: (budget, name) => {
      test
        .info()
        .annotations.push({ type: 'taps', description: `${name}: ${taps} (budget ${budget})` })
      expect(taps, `${name} took ${taps} taps`).toBeLessThanOrEqual(budget)
      taps = 0
    },
    page,
  }
}

test('a first-time student does the usability round on a phone', async ({ page, errors }) => {
  // Lunchtime on a day the test menu fully covers.
  await page.clock.setFixedTime(campusInstant(addDays(campusToday(), 1), '12:30'))
  const task = taskCounter(page)
  const nav = page.getByRole('navigation', { name: 'Main' })

  // 1. First look: the first screen says what the app is for and how to start.
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Get started' })).toBeInViewport()
  await expect(page.getByText(/dining hall/i).first()).toBeInViewport()

  // 2. Your dining hall: pick the school, see today's food.
  await task.choose(page.getByLabel('Your school'), { label: 'University of the Pacific' })
  await task.tap(page.getByRole('button', { name: 'Show my dining hall' }))
  await expect(page).toHaveURL(/\/dining$/)
  await expect(page.locator('.dining-food').first()).toBeVisible()
  task.done(2, 'find your dining hall')

  // 3. Log lunch: one tap on a food.
  await task.tap(page.getByRole('link', { name: /^Log Test grilled chicken/ }).first())
  await expect(page.locator('.toast')).toContainText('added to lunch')
  task.done(1, 'log lunch')

  // 4. Fix a mistake: from Today, open the food and change its servings.
  await task.tap(nav.getByRole('link', { name: 'Today' }))
  await task.tap(page.getByRole('link', { name: /^Edit Test grilled chicken/ }))
  await task.fill(page.getByLabel('Servings eaten'), '2')
  await task.tap(page.getByRole('button', { name: 'Save changes' }))
  await expect(page.locator('.toast')).toContainText('updated')
  task.done(4, 'fix a portion')

  // 5. Your targets: the profile's four quick answers, then save.
  await task.tap(nav.getByRole('link', { name: 'Profile' }))
  await task.fill(page.getByLabel('Age (years)'), '20')
  await task.tap(page.getByRole('radio', { name: 'Female' }))
  await task.fill(page.getByLabel('Height (cm)'), '165')
  await task.fill(page.getByLabel('Weight (kg)'), '60')
  await task.tap(page.getByRole('button', { name: 'Save profile' }))
  await expect(page.getByRole('status').filter({ hasText: 'Profile saved' })).toBeVisible()
  task.done(6, 'set your targets')

  // 6. A meal plan for the rest of today: opening Plan makes one.
  await task.tap(nav.getByRole('link', { name: 'Plan' }))
  await expect(page.getByText('Menu-based plan')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Log as planned' }).first()).toBeVisible()
  task.done(1, 'get a meal plan')

  // 7. Your schedule: a class tomorrow at 10.
  await task.tap(page.getByRole('link', { name: /^Open schedule/ }))
  await task.fill(page.getByLabel('Event name'), 'Biology')
  const tomorrow = new Date(`${addDays(campusToday(), 2)}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  })
  await task.tap(page.getByRole('checkbox', { name: tomorrow, exact: true }))
  await task.fill(page.getByLabel('Start time'), '10:00')
  await task.fill(page.getByLabel('End time'), '10:50')
  await task.tap(page.getByRole('button', { name: /^Add/ }))
  await expect(page.getByText('Biology').first()).toBeVisible()
  task.done(6, 'add a class')

  expect(errors).toEqual([])
})

test('on a phone, text is readable and nothing scrolls sideways', async ({ page }) => {
  for (const path of ['/', '/dining', '/log', '/meal-plan', '/profile', '/schedule', '/trends']) {
    await page.addInitScript(() => localStorage.setItem('cnp.school.v1', 'pacific'))
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    const report = await page.evaluate(() => {
      const tooSmall = []
      for (const element of document.querySelectorAll('main *')) {
        if (!element.childNodes.length) continue
        const ownText = [...element.childNodes].some(
          (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim(),
        )
        if (!ownText || !element.getClientRects().length) continue
        const size = parseFloat(getComputedStyle(element).fontSize)
        if (size < 12)
          tooSmall.push(`${element.tagName} "${element.textContent.trim().slice(0, 30)}" ${size}px`)
      }
      return {
        sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
        tooSmall: [...new Set(tooSmall)].slice(0, 5),
      }
    })
    expect(report.sideways, `${path} scrolls sideways`).toBe(false)
    expect(report.tooSmall, `${path} has text under 12 px`).toEqual([])
  }
})

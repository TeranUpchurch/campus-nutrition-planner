import AxeBuilder from '@axe-core/playwright'
import { test, expect, addDays, campusToday, settled } from './fixtures.js'

const PAGES = [
  { path: '/', heading: 'Dashboard' },
  { path: '/meal-plan', heading: 'Meal Plan' },
  { path: '/dining', heading: 'Campus Dining' },
  { path: '/log', heading: 'Log Food' },
  // The Manual entry tab: quick add and the full form (plan task M5).
  { path: '/log?source=manual', heading: 'Log Food' },
  // Log Food with a logged food, a saved meal and a favorite (plan task M7).
  { path: '/log?meal=lunch&with=saved', heading: 'Log Food', seed: 'saved' },
  { path: '/?with=food', heading: 'Dashboard', seed: 'saved' },
  { path: '/trends?with=food', heading: 'Trends', seed: 'saved' },
  { path: '/schedule', heading: 'Your Schedule' },
  { path: '/profile', heading: 'Your Profile' },
  // The nutrition report with nothing logged (plan task M6); with data in features.spec.js.
  { path: '/trends', heading: 'Trends' },
  // The optional weight log (plan task M10), empty and with weights.
  { path: '/weight', heading: 'Weight log' },
  { path: '/weight?with=weights', heading: 'Weight log', seed: 'saved' },
  // Help and About (plan tasks Q8, Q15).
  { path: '/help', heading: 'Help' },
  { path: '/about', heading: 'About' },
  { path: '/privacy', heading: 'Privacy' },
  { path: '/login', heading: 'Welcome back.' },
  { path: '/signup', heading: 'A fresh start.' },
]
const WIDTHS = [320, 375, 768, 1280]

// Every visible control that is smaller than 44 x 44 px. Radios and checkboxes are
// measured by their label; links inside running text are exempt (WCAG 2.5.8).
const smallTargets = () => {
  const inline = (element) =>
    element.tagName === 'A' &&
    ['P', 'LI', 'SPAN', 'SMALL', 'DD'].includes(element.parentElement?.tagName) &&
    element.parentElement.textContent.trim().length > element.textContent.trim().length + 3
  const hitBox = (element) => {
    const box = element.getBoundingClientRect()
    let [width, height] = [box.width, box.height]
    for (const pseudo of ['::before', '::after']) {
      const style = getComputedStyle(element, pseudo)
      if (style.content === 'none' || style.position !== 'absolute') continue
      const [top, right, bottom, left] = ['top', 'right', 'bottom', 'left'].map((side) =>
        parseFloat(style[side]),
      )
      if ([top, right, bottom, left].every(Number.isFinite)) {
        width = Math.max(width, box.width - left - right)
        height = Math.max(height, box.height - top - bottom)
      }
    }
    return [width, height]
  }
  return [
    ...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, summary'),
  ]
    .filter((element) => {
      const box = element.getBoundingClientRect()
      return box.width > 0 && box.height > 0 && !element.closest('[aria-hidden=true]')
    })
    .filter((element) => !inline(element))
    .map((element) => {
      const target =
        ['radio', 'checkbox'].includes(element.type) && element.closest('label')
          ? element.closest('label')
          : element
      const [width, height] = hitBox(target)
      return {
        name: (element.getAttribute('aria-label') || element.textContent).trim(),
        width,
        height,
      }
    })
    .filter(({ width, height }) => width < 43.5 || height < 43.5)
    .map(
      ({ name, width, height }) =>
        `${name.slice(0, 30)} ${Math.round(width)}x${Math.round(height)}`,
    )
}

/** Browser data for pages that look different once something is saved. */
const SEEDS = {
  saved: () => {
    const food = {
      name: 'Banana, raw',
      serving: '1 banana (126 g)',
      ingredients: '',
      servings: 1,
      source: 'manual',
      nutrients: { calories: 112, protein: 1.4 },
      dining: null,
    }
    return {
      'cnp.foodLog.v1': [{ ...food, id: 'seed-entry', date: campusToday(), meal: 'lunch' }],
      'cnp.water.v1': { [campusToday()]: 3 },
      'cnp.notes.v1': { [campusToday()]: 'Felt hungry after lunch' },
      'cnp.exercise.v1': [
        {
          id: 'seed-run',
          date: campusToday(),
          name: 'Running',
          minutes: 30,
          calories: 343,
          estimated: true,
        },
      ],
      'cnp.weight.v1': {
        unit: 'kg',
        days: {
          [campusToday()]: 70.4,
          [addDays(campusToday(), -3)]: 71,
          [addDays(campusToday(), -20)]: 71.6,
        },
      },
      'cnp.savedFoods.v1': [
        { id: 'seed-meal', kind: 'meal', name: 'Usual breakfast', foods: [food, food] },
        { id: 'seed-food', kind: 'food', name: 'Banana, raw', foods: [food] },
      ],
    }
  },
}

for (const { path, heading, seed } of PAGES) {
  test.describe(path, () => {
    test.beforeEach(async ({ page }) => {
      if (!seed) return
      await page.addInitScript((data) => {
        for (const [key, value] of Object.entries(data))
          if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value))
      }, SEEDS[seed]())
    })

    test('renders its heading and title without console errors', async ({ page, errors }) => {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
      await expect(page).toHaveTitle(/Campus Nutrition Planner/)
      expect(errors).toEqual([])
    })

    test('fits every width with 44 px tap targets', async ({ page }) => {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 })
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
        await expect(page.locator('.page-loading')).toHaveCount(0)
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(0)
        expect(await page.evaluate(smallTargets), `small tap targets at ${width}px`).toEqual([])
      }
    })

    test('has no detectable WCAG A/AA violations', async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
      // The heading is outside the lazily loaded page, so it can show while the page
      // is still "Loading…" mid fade-in, which axe reads as low contrast. Wait for it.
      await expect(page.locator('.page-loading')).toHaveCount(0)
      await settled(page)
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(
        violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`),
      ).toEqual([])
    })
  })
}

test('unknown routes show a not-found page inside the app', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  // Not "coming soon", and not indexed as a copy of the app (issue 67).
  await expect(page.getByText(/coming soon/i)).toHaveCount(0)
  await expect(page.locator('head meta[name="robots"][content="noindex"]')).toHaveCount(1)
  // The same card frame as other pages (its class was renamed once and lost it).
  await expect(page.getByRole('main')).not.toHaveCSS('box-shadow', 'none')
  await page.getByRole('main').getByRole('link', { name: 'Go to Dashboard' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
  await expect(page.locator('head meta[name="robots"]')).toHaveCount(0)
})

test('laptops get a labelled side bar with the secondary pages and the theme switch', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  const more = page.getByRole('navigation', { name: 'Secondary' })
  await expect(more.getByRole('link', { name: 'Schedule' })).toBeVisible()
  await expect(more.getByRole('link', { name: 'Trends' })).toBeVisible()
  await expect(more.getByRole('link', { name: 'Weight' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Main' }).getByText('Log Food')).toBeVisible()
  // One theme switch, in the side bar, not the header.
  await expect(page.getByLabel('Color theme')).toHaveCount(1)
  await expect(page.locator('.navbar').getByLabel('Color theme')).toBeVisible()
  await more.getByRole('link', { name: 'Trends' }).click()
  await expect(page).toHaveURL(/\/trends$/)
  await expect(more.getByRole('link', { name: 'Trends' })).toHaveAttribute('aria-current', 'page')
})

test('phones keep the five-tab bar and the theme switch in the top bar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Secondary' })).toBeHidden()
  await expect(page.getByLabel('Color theme')).toHaveCount(1)
  await expect(page.locator('.app__header').getByLabel('Color theme')).toBeVisible()
})

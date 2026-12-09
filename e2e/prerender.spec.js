// Prerendered public pages and icons (plan task Q10, issue 97).
import { test, expect } from './fixtures.js'

test('public pages are served as real HTML with their own title and canonical link', async ({
  request,
}) => {
  const html = await (await request.get('/dining')).text()
  expect(html).toContain('<title>Campus Dining · Campus Nutrition Planner</title>')
  expect(html).toContain('rel="canonical" href="https://campus-nutrition.netlify.app/dining"')
  expect(html).toContain('<h1>Campus Dining</h1>')
  expect(html).toContain('rel="apple-touch-icon"')
  const icon = await request.get('/favicon.svg')
  expect(await icon.text()).toContain('#395917')
})

test('the app replaces the prerendered text when it starts', async ({ page, errors }) => {
  await page.goto('/about')
  await expect(page.getByRole('heading', { level: 1, name: 'About' })).toBeVisible()
  await expect(page.locator('.prerender')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  // Moving to another page updates the description for sharing.
  await page.getByRole('navigation').getByRole('link', { name: 'Log' }).first().click()
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    'Add your own food or choose from your campus dining menu.',
  )
  expect(errors).toEqual([])
})

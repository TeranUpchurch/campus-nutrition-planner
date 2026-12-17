// Saving tells the truth, and open forms never write back older data: a failed
// save is reported as a failure, and a form left open while another tab (or
// device sync) saves newer data shows that data instead of overwriting it.
import { test, expect, VALID_PROFILE } from './fixtures.js'

const PROFILE_KEY = 'cnp.profile.v1'

/** Makes this browser refuse to store `key`, as a full or blocked storage does. */
async function refuseToStore(page, key) {
  await page.evaluate((blocked) => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === blocked)
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
      return setItem.call(this, name, value)
    }
  }, key)
}

test('a profile that could not be saved says so instead of "Profile saved"', async ({ page }) => {
  await page.addInitScript(
    (profile) => localStorage.setItem('cnp.profile.v1', JSON.stringify(profile)),
    VALID_PROFILE,
  )
  await page.goto('/profile')
  await refuseToStore(page, PROFILE_KEY)
  await page.getByLabel('Age (years)').fill('21')
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByText(/storage for this site is full/)).toBeVisible()
  await expect(page.getByText(/Profile saved/)).toHaveCount(0)
  // Nothing changed: the stored profile still has the old age.
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), PROFILE_KEY)
  expect(String(stored.age)).toBe('20')
})

test('an open profile form shows a newer profile saved in another tab', async ({ context }) => {
  const first = await context.newPage()
  await first.addInitScript((profile) => {
    if (!localStorage.getItem('cnp.profile.v1'))
      localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
  }, VALID_PROFILE)
  await first.goto('/profile')
  await expect(first.getByLabel('Age (years)')).toHaveValue('20')

  const second = await context.newPage()
  await second.goto('/profile')
  await second.getByLabel('Age (years)').fill('22')
  await second.getByRole('button', { name: 'Save profile' }).click()
  await expect(second.getByText(/Profile saved/)).toBeVisible()

  // The first tab had no unsaved edits, so it now shows 22; saving it again
  // keeps 22 instead of writing the old 20 back.
  await expect(first.getByLabel('Age (years)')).toHaveValue('22')
  await first.getByRole('button', { name: 'Save profile' }).click()
  const stored = await first.evaluate((key) => JSON.parse(localStorage.getItem(key)), PROFILE_KEY)
  expect(stored.age).toBe(22)
})

test('an open day note shows a newer note saved in another tab', async ({ context }) => {
  const first = await context.newPage()
  await first.goto('/log')
  const note = first.getByLabel(/^Notes for this day/)
  await note.fill('Hungry after lunch')
  await note.blur()
  await expect(first.getByText('Note saved.')).toBeVisible()

  const second = await context.newPage()
  await second.goto('/log')
  const other = second.getByLabel(/^Notes for this day/)
  await expect(other).toHaveValue('Hungry after lunch')
  await other.fill('Hungry after lunch, ate fruit')
  await other.blur()
  await expect(second.getByText('Note saved.')).toBeVisible()

  // Focusing and leaving the first tab's box must not write the old text back.
  await expect(note).toHaveValue('Hungry after lunch, ate fruit')
  await note.focus()
  await note.blur()
  await expect(other).toHaveValue('Hungry after lunch, ate fruit')
  await second.reload()
  await expect(second.getByLabel(/^Notes for this day/)).toHaveValue(
    'Hungry after lunch, ate fruit',
  )
})

test.describe('the barcode camera', () => {
  // A stand-in camera and barcode reader: the camera answers after a short
  // wait, like a permission prompt, and every stream it hands out is recorded.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.__streams = []
      window.BarcodeDetector = class {
        static async getSupportedFormats() {
          return ['ean_13', 'ean_8', 'upc_a', 'upc_e']
        }
        async detect() {
          return []
        }
      }
      navigator.mediaDevices.getUserMedia = () =>
        new Promise((resolve) =>
          setTimeout(() => {
            const canvas = document.createElement('canvas')
            canvas.getContext('2d').fillRect(0, 0, 4, 4)
            const stream = canvas.captureStream()
            window.__streams.push(stream)
            resolve(stream)
          }, 400),
        )
    })
  })

  const liveTracks = (page) =>
    page.evaluate(
      () =>
        window.__streams
          .flatMap((stream) => stream.getTracks())
          .filter((t) => t.readyState === 'live').length,
    )

  test('stops if the student leaves before the camera starts', async ({ page }) => {
    await page.goto('/log?source=manual')
    await page.getByRole('button', { name: 'Scan with camera' }).click()
    await page.getByRole('button', { name: 'Common foods' }).click()
    await page.waitForFunction(() => window.__streams.length === 1)
    await expect.poll(() => liveTracks(page)).toBe(0)
  })

  test('a double tap starts one camera, and Stop turns it off', async ({ page }) => {
    await page.goto('/log?source=manual')
    await page.getByRole('button', { name: 'Scan with camera' }).dblclick()
    await page.waitForFunction(() => window.__streams.length >= 1)
    await page.waitForTimeout(600)
    expect(await page.evaluate(() => window.__streams.length)).toBe(1)
    await page.getByRole('button', { name: 'Stop camera' }).click()
    await expect.poll(() => liveTracks(page)).toBe(0)
  })
})

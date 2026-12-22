// Accounts end to end (AGENT_NOTES issue 99): real sign-up, sign-in and sign-out
// against the real API and a throwaway MongoDB (support/api-server.mjs). Each
// test uses new email addresses and its own client address, so tests never share
// accounts or rate limits.
import AxeBuilder from '@axe-core/playwright'
import {
  test,
  expect,
  VALID_PROFILE,
  addDays,
  campusInstant,
  campusToday,
  settled,
} from './fixtures.js'

const PASSWORD = 'plum orchard lantern 42'
const uniqueEmail = (label) =>
  `${label}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@example.com`

async function fillSignUp(page, { name = 'Alex Chen', email, password = PASSWORD, confirm }) {
  await page.getByLabel('Your name').fill(name)
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByLabel('Confirm password').fill(confirm ?? password)
  await page.getByRole('button', { name: 'Create account' }).click()
}

async function signUp(page, details) {
  await page.goto('/signup')
  await fillSignUp(page, details)
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
}

async function signIn(page, email, password = PASSWORD) {
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}

/** Signs out through the dialog; `remove` also clears this account's entries (S17). */
async function signOut(page, { remove = false } = {}) {
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click()
  const dialog = page.getByRole('dialog', { name: 'Sign out?' })
  if (remove) {
    await dialog.getByLabel('Also remove my entries from this browser').check()
    await dialog.getByRole('button', { name: 'Sign out and remove' }).click()
  } else {
    await dialog.getByRole('button', { name: 'Sign out', exact: true }).click()
  }
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
}

/** Logs the first search result for `query` to lunch today; returns its name. */
async function logFood(page, query) {
  await page.goto('/log?meal=lunch')
  await page.locator('#log-common-search').fill(query)
  const first = page.getByRole('button', { name: /^Select / }).first()
  await expect(first).toBeVisible()
  const name = (await first.getAttribute('aria-label'))?.replace(/^Select /, '').split(',')[0]
  await first.click()
  await page.getByRole('button', { name: 'Add to food log' }).click()
  await expect(page.locator('.toast')).toContainText('added to lunch')
  return name
}

test.describe('Accounts', () => {
  // Each sign-up and sign-in runs a deliberately slow password check, and the
  // server allows only two at once; with parallel workers these tests queue.
  test.describe.configure({ timeout: 60_000 })
  test('sign up, stay signed in after a reload, sign out, and sign back in', async ({
    page,
    errors,
  }) => {
    const email = uniqueEmail('lifecycle')
    const signupResponse = page.waitForResponse('**/api/auth/signup')
    await signUp(page, { name: 'Jordan Lee', email })
    // Lands on the Dashboard, signed in, with the name in the header.
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('.account-control__name')).toHaveText('Jordan Lee')
    // The account link carries the email as its tooltip (docs/UX_PLAN.md, U14).
    await expect(page.locator('.account-control__account')).toHaveAttribute('title', email)

    await page.reload()
    await expect(page.locator('.account-control__name')).toHaveText('Jordan Lee')

    // The session cookie is private to the API: scripts on the page cannot read it.
    // Checked on the header itself: WebKit on Windows reports every cookie as SameSite=None.
    const setCookie = await (await signupResponse).headerValue('set-cookie')
    expect(setCookie).toMatch(/^cnp_session=/)
    for (const part of ['HttpOnly', 'SameSite=Lax', 'Path=/api']) expect(setCookie).toContain(part)
    expect(await page.evaluate(() => document.cookie)).not.toContain('cnp_session')

    await signOut(page)
    expect((await page.context().cookies()).some((c) => c.name === 'cnp_session')).toBe(false)

    // Signing in from the header comes back to the page you were on.
    await page.goto('/schedule')
    await page.getByRole('link', { name: 'Sign in' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Welcome back.' })).toBeVisible()
    await signIn(page, email.toUpperCase())
    await expect(page).toHaveURL(/\/schedule$/)
    await expect(page.locator('.account-control__name')).toHaveText('Jordan Lee')
    expect(errors).toEqual([])
  })

  test('each account and the guest keep their own food log, profile and schedule', async ({
    page,
  }) => {
    // As a guest.
    const guestFood = await logFood(page, 'banana')
    // A new account starts empty: guest data is not copied into it.
    const email = uniqueEmail('separate')
    await signUp(page, { email })
    await page.goto('/log')
    await expect(
      page.getByRole('button', { name: new RegExp(`^Remove ${guestFood}`) }),
    ).toHaveCount(0)
    const accountFood = await logFood(page, 'yogurt')

    await signOut(page)
    await page.goto('/log')
    await expect(
      page.getByRole('button', { name: new RegExp(`^Remove ${guestFood}`) }),
    ).toHaveCount(1)
    await expect(
      page.getByRole('button', { name: new RegExp(`^Remove ${accountFood}`) }),
    ).toHaveCount(0)

    // A second account sees neither.
    await signUp(page, { name: 'Sam Rivera', email: uniqueEmail('second') })
    await page.goto('/log')
    // Food entries only: the water card also has a "Remove a cup of water" button.
    await expect(page.locator('.log-food__journal .log-food__entry')).toHaveCount(0)
    await signOut(page)

    // Back in the first account, its own food is still there.
    await page.goto('/login')
    await signIn(page, email)
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
    await page.goto('/log')
    await expect(
      page.getByRole('button', { name: new RegExp(`^Remove ${accountFood}`) }),
    ).toHaveCount(1)
    await expect(
      page.getByRole('button', { name: new RegExp(`^Remove ${guestFood}`) }),
    ).toHaveCount(0)
  })

  test('saved meals and favorites belong to one account or the guest', async ({ page }) => {
    const food = await logFood(page, 'banana')
    await page
      .getByRole('region', { name: 'Recent foods' })
      // The helper returns the name up to its first comma ("Banana" for "Banana, raw").
      .getByRole('button', { name: new RegExp(`^Favorite \\(${food}`) })
      .click()
    await expect(page.locator('.toast')).toContainText('added to favorites')
    const saved = page.getByRole('region', { name: 'Saved meals and favorites' })
    await expect(saved).toContainText(food)

    // A new account starts with nothing saved; the guest's favorites stay the guest's.
    await signUp(page, { email: uniqueEmail('saved') })
    await page.goto('/log')
    await expect(saved).toHaveCount(0)
    await signOut(page)
    await page.goto('/log')
    await expect(saved).toContainText(food)
  })

  test('water belongs to one account or the guest', async ({ page }) => {
    await page.goto('/')
    const water = page.getByRole('region', { name: 'Water' })
    await water.getByRole('button', { name: 'Add a cup of water' }).click()
    await expect(water).toContainText('1 cup')
    await signUp(page, { email: uniqueEmail('water') })
    await page.goto('/')
    await expect(water).toContainText('0 cups')
    await signOut(page)
    await page.goto('/')
    await expect(water).toContainText('1 cup')
  })

  test('daily notes belong to one account or the guest', async ({ page }) => {
    await page.goto('/log')
    const note = page.getByLabel(/^Notes for this day/)
    await note.fill('Guest note')
    await page.getByRole('button', { name: 'Save note' }).click()
    await expect(page.getByText('Note saved.')).toBeVisible()
    await signUp(page, { email: uniqueEmail('notes') })
    await page.goto('/log')
    await expect(note).toHaveValue('')
    await signOut(page)
    await page.goto('/log')
    await expect(note).toHaveValue('Guest note')
  })

  test('weights belong to one account or the guest', async ({ page }) => {
    await page.goto('/weight')
    await page.getByLabel(/^Weight \(/).fill('70')
    await page.getByRole('button', { name: 'Save weight' }).click()
    await expect(page.getByText(/^Show 1 logged weight/)).toBeVisible()
    await signUp(page, { email: uniqueEmail('weight') })
    await page.goto('/weight')
    await expect(page.getByText('No weights logged in the last 30 days.')).toBeVisible()
    await signOut(page)
    await page.goto('/weight')
    await expect(page.getByText(/^Show 1 logged weight/)).toBeVisible()
  })

  test('activity belongs to one account or the guest', async ({ page }) => {
    await page.goto('/log')
    const activity = page.getByRole('region', { name: 'Activity' })
    await activity.getByRole('button', { name: 'Add activity' }).click()
    await page.getByLabel('Minutes').fill('20')
    await activity.getByRole('button', { name: 'Add activity' }).click()
    await expect(activity.getByText('Walking · 20 min')).toBeVisible()
    await signUp(page, { email: uniqueEmail('activity') })
    await page.goto('/log')
    await expect(activity.getByText('Walking · 20 min')).toHaveCount(0)
    await signOut(page)
    await page.goto('/log')
    await expect(activity.getByText('Walking · 20 min')).toBeVisible()
  })

  test('AI estimates from a description fill in the form to check, for signed-in students', async ({
    page,
  }) => {
    await page.goto('/log?source=manual&meal=lunch')
    const ai = page.getByRole('region', { name: 'Describe it and get an AI estimate' })
    await expect(ai.getByText(/sent to Anthropic’s Claude AI/)).toBeVisible()
    await expect(ai.getByRole('link', { name: 'Sign in to use AI estimates' })).toBeVisible()
    await expect(ai.getByLabel('What did you eat?')).toHaveCount(0)

    await signUp(page, { email: uniqueEmail('ai') })
    await page.goto('/log?source=manual&meal=lunch')
    await ai.getByRole('button', { name: 'Estimate with AI' }).click()
    await expect(ai.getByText('Describe what you ate first.')).toBeVisible()
    await ai.getByLabel('What did you eat?').fill('pizza')
    await ai.getByRole('button', { name: 'Estimate with AI' }).click()
    await expect(ai.getByText(/No foods were found/)).toBeVisible()
    await ai.getByLabel('What did you eat?').fill('a turkey sandwich and an apple')
    await ai.getByRole('button', { name: 'Estimate with AI' }).click()
    await expect(
      ai.getByText('Here are 2 estimates. Choose one to check and add it.'),
    ).toBeVisible()
    // Nothing is logged until the student checks and adds it.
    await ai.getByRole('button', { name: 'Check and add (Apple, medium)' }).click()
    await expect(page.getByLabel('Food name')).toBeFocused()
    await expect(page.getByLabel('Food name')).toHaveValue('Apple, medium')
    await expect(page.locator('#food-calories')).toHaveValue('95')
    await page
      .getByRole('button', { name: /^Add to/ })
      .last()
      .click()
    await expect(page.getByRole('button', { name: /^Remove Apple, medium/ })).toBeVisible()
  })

  test('sign-up explains each problem and focuses the field to fix', async ({ page }) => {
    await page.goto('/signup')
    // Passwords that do not match never reach the server.
    let requests = 0
    page.on('request', (request) => {
      if (request.url().includes('/api/auth/signup')) requests++
    })
    await fillSignUp(page, { email: uniqueEmail('mismatch'), confirm: 'something else entirely' })
    await expect(page.getByText('Your passwords do not match.')).toBeVisible()
    await expect(page.getByLabel('Confirm password')).toBeFocused()
    expect(requests).toBe(0)

    // A short password is stopped by the browser (minlength 12) before sending.
    await fillSignUp(page, { email: uniqueEmail('short'), password: 'short', confirm: 'short' })
    expect(requests).toBe(0)
    expect(
      await page
        .getByLabel('Password', { exact: true })
        .evaluate((input) => input.validity.tooShort),
    ).toBe(true)

    // An easy-to-guess password is refused before sending, with the reason.
    await page.goto('/signup')
    await page.getByLabel('Password', { exact: true }).fill('password12345')
    await expect(page.getByText('Strength: Too easy to guess')).toBeVisible()
    await page.getByLabel('Password', { exact: true }).fill('plum orchard lantern 42')
    await expect(page.getByText(/Strength: (Good|Strong)/)).toBeVisible()
    await fillSignUp(page, {
      email: uniqueEmail('common'),
      password: 'Password12345',
      confirm: 'Password12345',
    })
    await expect(page.getByText(/This is a very common password/)).toBeVisible()
    await expect(page.getByLabel('Password', { exact: true })).toBeFocused()
    expect(requests).toBe(0)

    // An email that is already registered gets a clear message and no account.
    const email = uniqueEmail('taken')
    await signUp(page, { email })
    await signOut(page)
    await page.goto('/signup')
    await fillSignUp(page, { name: 'Someone Else', email })
    await expect(page.getByRole('alert')).toContainText('An account with this email already exists')
    await expect(page.getByRole('alert')).toBeFocused()
    await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0)
  })

  test('wrong passwords and unknown emails get the same answer; repeated failures are limited', async ({
    page,
  }) => {
    // Twelve password checks, each about 250 ms of server CPU, and the server
    // runs only a few at once (passwords.js). With parallel workers signing in
    // too they queue, so this test gets triple time instead of flaking.
    test.slow()
    const email = uniqueEmail('limited')
    await signUp(page, { email })
    await signOut(page)
    await page.goto('/login')

    await signIn(page, email, 'not the right password')
    const alert = page.getByRole('alert')
    await expect(alert).toHaveText('Email or password is incorrect.')
    await expect(alert).toBeFocused()
    // The same words for an address with no account, so emails cannot be probed.
    await signIn(page, uniqueEmail('nobody'), 'not the right password')
    await expect(alert).toHaveText('Email or password is incorrect.')

    // Ten failures for one account, then it is paused for everyone (S4).
    for (let attempt = 2; attempt <= 10; attempt++) {
      await signIn(page, email, `wrong password ${attempt}`)
      await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled()
    }
    await signIn(page, email, PASSWORD)
    await expect(alert).toContainText('Too many sign-in attempts for this account')
    await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0)
  })

  test('a session ended elsewhere shows you as signed out, and guest data is untouched', async ({
    page,
    context,
  }) => {
    const guestFood = await logFood(page, 'banana')
    await signUp(page, { email: uniqueEmail('ended') })
    await page.goto('/log')
    // The session ends on the server (for example signed out on another tab).
    await page.evaluate(() =>
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CNP-Request': '1' },
        body: '{}',
      }),
    )
    await context.clearCookies()
    await page.reload()
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
    await expect(
      page.getByRole('button', { name: new RegExp(`^Remove ${guestFood}`) }),
    ).toHaveCount(1)
  })

  test('the sign-in page works with only a keyboard, and the password can be shown', async ({
    page,
  }) => {
    const email = uniqueEmail('keyboard')
    await signUp(page, { email })
    await signOut(page)
    await page.goto('/login')
    await page.getByLabel('Email address').focus()
    await page.keyboard.type(email)
    await page.keyboard.press('Tab')
    await expect(page.getByLabel('Password', { exact: true })).toBeFocused()
    await page.keyboard.type(PASSWORD)
    await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'password')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Show password' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text')
    await expect(page.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await page.getByLabel('Password', { exact: true }).press('Enter')
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
  })

  test('a link to another site after sign-in is ignored', async ({ page }) => {
    const email = uniqueEmail('redirect')
    await signUp(page, { email })
    await signOut(page)
    // The return address only ever comes from in-app navigation state; query
    // strings and protocol-relative paths cannot send a student elsewhere.
    await page.goto('/login?next=https://evil.example/&from=//evil.example')
    await signIn(page, email)
    await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:\d+\/$/)
  })

  // Playwright's Firefox crashes ("Page crashed") during axe scans of these forms
  // on Windows (issue 96); Chrome and WebKit run them.
  test('the sign-in page with an error passes axe', async ({ page, browserName }) => {
    test.skip(browserName === 'firefox', 'Playwright Firefox crashes during this axe scan')
    await page.goto('/login')
    await signIn(page, uniqueEmail('axe'), 'not the right password')
    await expect(page.getByRole('alert')).toBeVisible()
    await settled(page)
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    expect(violations).toEqual([])
  })

  test('the sign-up page with an error passes axe', async ({ page, browserName }) => {
    test.skip(browserName === 'firefox', 'Playwright Firefox crashes during this axe scan')
    await page.goto('/signup')
    await fillSignUp(page, { email: uniqueEmail('axe2'), confirm: 'does not match at all' })
    await expect(page.getByText('Your passwords do not match.')).toBeVisible()
    await settled(page)
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    expect(violations).toEqual([])
  })
})

test.describe('AI-assisted plans (local stand-in, no AI credits)', () => {
  test('a signed-in student gets a Claude-assisted plan; a guest gets a menu-based one', async ({
    page,
  }) => {
    // Tomorrow morning, so every meal is still ahead whatever time the tests run.
    const tomorrow = addDays(campusToday(), 1)
    await page.clock.setFixedTime(campusInstant(tomorrow, '07:00'))
    await page.addInitScript((profile) => {
      localStorage.setItem('cnp.school.v1', 'pacific')
      localStorage.setItem('cnp.profile.v1', JSON.stringify(profile))
    }, VALID_PROFILE)

    await page.goto('/meal-plan')
    await expect(page.getByText('Menu-based plan')).toBeVisible()
    await expect(page.getByText(/Test stand-in picked/)).toHaveCount(0)

    await signUp(page, { email: uniqueEmail('ai') })
    // Profiles belong to each account: give this account one through the form.
    const user = await page.evaluate(() => fetch('/api/auth/me').then((r) => r.json()))
    await page.evaluate(
      ({ id, profile }) =>
        localStorage.setItem(`cnp.profile.v1.user.${id}`, JSON.stringify(profile)),
      { id: user.user.id, profile: VALID_PROFILE },
    )
    await page.goto('/meal-plan')
    // A plan can take longer than the usual 5 s when the whole suite runs at once.
    await expect(page.locator('.planner__badge')).toHaveText('Claude-assisted', { timeout: 15_000 })
    // Each meal shows the reason the AI gave, and only foods from the menu.
    await expect(page.getByText('Test stand-in picked this option for breakfast.')).toBeVisible()
    await expect(page.getByText('Test stand-in picked this option for dinner.')).toBeVisible()
    await expect(page.getByText(/Test salmon|Test roasted vegetables/).first()).toBeVisible()
  })
})

test.describe('Account controls on Profile (plan task S7)', () => {
  test.describe.configure({ timeout: 60_000 }) // several password checks; see 'Accounts'
  test('changing the password signs out other devices; sign out everywhere ends this one too', async ({
    page,
    browser,
    baseURL,
    browserName,
  }, testInfo) => {
    const email = uniqueEmail('account')
    await signUp(page, { email })
    // A second browser stands in for another device.
    const other = await browser.newContext({
      baseURL,
      extraHTTPHeaders: { 'X-Forwarded-For': `10.77.${testInfo.workerIndex}.9` },
    })
    const phone = await other.newPage()
    await phone.goto('/login')
    await signIn(phone, email)
    await expect(phone.getByRole('button', { name: 'Sign out' })).toBeVisible()

    await page.goto('/profile')
    const account = page.getByRole('region', { name: 'Account' })
    await expect(account.getByText(`Signed in as ${email}.`)).toBeVisible()
    // Folded until asked for (docs/UX_PLAN.md, U15); opening it focuses the first field.
    await expect(account.getByLabel('Current password')).toHaveCount(0)
    await account.getByRole('button', { name: 'Change your password' }).click()
    await expect(account.getByLabel('Current password')).toBeFocused()
    // Chrome only: Playwright's Firefox crashes during axe scans of password forms.
    if (browserName === 'chromium') {
      await settled(page)
      const axe = await new AxeBuilder({ page })
        .include('.profile__account')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(axe.violations.map((violation) => violation.id)).toEqual([])
    }
    await account.getByLabel('Current password').fill('not my password at all')
    await account.getByLabel('New password', { exact: true }).fill('violet canyon breakfast 7')
    await account.getByLabel('Confirm new password').fill('violet canyon breakfast 7')
    await account.getByRole('button', { name: 'Change password' }).click()
    await expect(account.getByText('Your current password is not right.')).toBeVisible()
    await expect(account.getByLabel('Current password')).toBeFocused()

    await account.getByLabel('Current password').fill(PASSWORD)
    await account.getByRole('button', { name: 'Change password' }).click()
    await expect(
      account.getByText('Password changed. You were signed out on your other devices.'),
    ).toBeVisible()
    // The form folds away again, focus back on its button.
    await expect(account.getByRole('button', { name: 'Change your password' })).toBeFocused()
    await phone.reload()
    await expect(phone.getByRole('link', { name: 'Sign in' })).toBeVisible()

    // The new password works on the other device; then sign out everywhere ends both.
    await phone.goto('/login')
    await signIn(phone, email, 'violet canyon breakfast 7')
    await expect(phone.getByRole('button', { name: 'Sign out' })).toBeVisible()
    await account.getByRole('button', { name: 'Sign out everywhere' }).click()
    await account.getByRole('button', { name: 'Cancel' }).click()
    await account.getByRole('button', { name: 'Sign out everywhere' }).click()
    await account.getByRole('button', { name: 'Yes, sign out everywhere' }).click()
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Account' })).toHaveCount(0)
    await phone.reload()
    await expect(phone.getByRole('link', { name: 'Sign in' })).toBeVisible()
    await other.close()
  })
  test('delete my account needs the password, removes the account and this browser’s copy, and keeps guest data', async ({
    page,
  }) => {
    const guestFood = await logFood(page, 'banana')
    const email = uniqueEmail('delete')
    await signUp(page, { email })
    const accountFood = await logFood(page, 'yogurt')
    await page.goto('/profile#account')
    const account = page.getByRole('region', { name: 'Account' })
    await account.getByRole('button', { name: 'Delete my account…' }).click()
    const password = account.getByLabel('Enter your password to confirm')
    await expect(password).toBeFocused()
    await account.getByRole('button', { name: 'Delete my account', exact: true }).click()
    await expect(account.getByText('Enter your password to delete your account.')).toBeVisible()
    await password.fill('not my password at all')
    await account.getByRole('button', { name: 'Delete my account', exact: true }).click()
    await expect(account.getByText('Your password is not right.')).toBeVisible()
    await expect(password).toBeFocused()
    await account.getByRole('button', { name: 'Cancel' }).click()
    await expect(account.getByRole('button', { name: 'Delete my account…' })).toBeFocused()

    await account.getByRole('button', { name: 'Delete my account…' }).click()
    await account.getByLabel('Enter your password to confirm').fill(PASSWORD)
    await account.getByRole('button', { name: 'Delete my account', exact: true }).click()
    await expect(page.locator('.toast--open')).toContainText('Your account was deleted.')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
    // This browser's copy of the account is gone; the guest's food is still here.
    const keys = await page.evaluate(() => Object.keys(localStorage))
    expect(keys.filter((key) => key.includes('.user.'))).toEqual([])
    await page.goto('/log')
    const removeButton = (food) => page.getByRole('button', { name: new RegExp(`^Remove ${food}`) })
    await expect(removeButton(guestFood)).toHaveCount(1)
    await expect(removeButton(accountFood)).toHaveCount(0)
    // The account no longer exists.
    await page.goto('/login')
    await signIn(page, email)
    await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.')
  })
})

test.describe('Finding your account (docs/UX_PLAN.md, U14 and U16)', () => {
  test('signing up or in says so once; opening /login while signed in does not', async ({
    page,
  }) => {
    const email = uniqueEmail('welcome')
    await signUp(page, { email })
    await expect(page.locator('.toast')).toContainText('Account created. Welcome, Alex Chen.')
    await page
      .locator('.toast')
      .getByRole('button', { name: /close|dismiss/i })
      .click()
    // Already signed in: /login just returns to the app, with no second welcome.
    await page.goto('/login')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('.toast--open')).toHaveCount(0)
    await signOut(page)
    await page.goto('/login')
    await signIn(page, email)
    await expect(page.locator('.toast')).toContainText('Signed in. Welcome back, Alex Chen.')
  })

  test('when the account check fails, a signed-in student keeps their own entries, not a guest view', async ({
    page,
  }) => {
    await signUp(page, { email: uniqueEmail('unreachable') })
    const first = await logFood(page, 'banana')
    const { user } = await page.evaluate(() => fetch('/api/auth/me').then((r) => r.json()))
    const accountKey = `cnp.foodLog.v1.user.${user.id}`

    // The server cannot answer "who is signed in" (down, or a very slow network).
    let failing = true
    await page.route('**/api/auth/me', (route) =>
      failing ? route.fulfill({ status: 503, json: { message: 'Unavailable' } }) : route.fallback(),
    )
    await page.goto('/log?meal=lunch')
    await expect(page.locator('.account-banner')).toBeVisible()
    await expect(page.locator('.log-food__journal').getByText(first).first()).toBeVisible()
    // Something logged now goes to the account's entries, not the guest's.
    const second = await logFood(page, 'apple')
    const stored = await page.evaluate(
      (key) => ({
        account: localStorage.getItem(key) ?? '',
        guest: localStorage.getItem('cnp.foodLog.v1'),
      }),
      accountKey,
    )
    expect(stored.account).toContain(second)
    expect(stored.guest).toBeNull()

    failing = false
    await page.reload()
    await expect(page.getByRole('banner').getByRole('button', { name: 'Sign out' })).toBeVisible()
    await expect(page.locator('.account-banner')).toBeHidden()
  })

  test('the header account link opens Profile at the Account section', async ({ page }) => {
    await signUp(page, { email: uniqueEmail('find') })
    await page.getByRole('link', { name: /^Alex Chen\s*\(your account\)$/ }).click()
    await expect(page).toHaveURL(/\/profile#account$/)
    const heading = page.getByRole('heading', { level: 2, name: 'Account' })
    await expect(heading).toBeFocused()
    await expect(heading).toBeInViewport()
    // The destructive choice comes last.
    const account = page.getByRole('region', { name: 'Account' })
    const headings = await account.getByRole('heading', { level: 3 }).allTextContents()
    expect(headings.at(-1)).toBe('Delete my account')
  })
})

test.describe('Signing out on a shared computer (plan task S17)', () => {
  test.describe.configure({ timeout: 60_000 }) // several password checks; see 'Accounts'
  test('sign-out asks each time; removing clears only this account’s entries', async ({ page }) => {
    const email = uniqueEmail('shared')
    await signUp(page, { email })
    const food = await logFood(page, 'rice')
    await page.evaluate(() => localStorage.setItem('cnp.theme.v1', '"dark"'))
    const accountKeys = () =>
      page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes('.user.')))
    expect((await accountKeys()).length).toBeGreaterThan(0)

    // Escape and Cancel leave everything as it was.
    await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click()
    const dialog = page.getByRole('dialog', { name: 'Sign out?' })
    await expect(dialog).toBeVisible()
    await settled(page)
    const axe = await new AxeBuilder({ page })
      .include('.sign-out-dialog')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(axe.violations.map((violation) => violation.id)).toEqual([])
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click()
    await dialog.getByLabel('Also remove my entries from this browser').check()
    // Sync is on in the e2e server, so the note says entries come back (owner wording).
    await expect(
      dialog.getByText('Your account keeps the last 90 days', { exact: false }),
    ).toBeVisible()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByRole('banner').getByRole('button', { name: 'Sign out' })).toBeVisible()

    // Keeping: entries stay and come back on the next sign-in.
    await signOut(page)
    expect((await accountKeys()).length).toBeGreaterThan(0)
    await page.goto('/login')
    await signIn(page, email)
    await expect(page.getByRole('banner').getByRole('button', { name: 'Sign out' })).toBeVisible()
    await page.goto('/log')
    await expect(page.getByRole('button', { name: new RegExp(`^Remove ${food}`) })).toHaveCount(1)

    // Removing: this account's entries go; device settings stay.
    await signOut(page, { remove: true })
    expect(await accountKeys()).toEqual([])
    expect(await page.evaluate(() => localStorage.getItem('cnp.theme.v1'))).toBe('"dark"')
    await page.goto('/login')
    await signIn(page, email)
    await expect(page.getByRole('banner').getByRole('button', { name: 'Sign out' })).toBeVisible()
    // With device sync on, the account's copy comes back on the
    // next sign-in; only this browser was cleared.
    await page.goto('/log')
    await expect(page.getByRole('button', { name: new RegExp(`^Remove ${food}`) })).toHaveCount(1)
  })
})

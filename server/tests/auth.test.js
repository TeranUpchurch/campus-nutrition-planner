const assert = require('node:assert/strict')
const test = require('node:test')
const express = require('express')
const { randomUUID } = require('node:crypto')
const { once } = require('node:events')
const { createAuthRouter } = require('../src/routes/authRoutes')
const { hashPassword, verifyPassword } = require('../src/services/passwords')
const { tokenHash } = require('../src/middleware/auth')
const authStore = require('../src/services/authStore')
const env = require('../src/config/env')

const credentials = {
  name: 'Alex Chen',
  email: 'alex@example.com',
  password: 'a long test passphrase',
}

function memoryStore() {
  const users = new Map()
  const sessions = new Map()
  return {
    users,
    sessions,
    async ready() {},
    async createUser(data) {
      if (users.has(data.email)) throw Object.assign(new Error('duplicate'), { code: 11000 })
      const user = { ...data, _id: randomUUID() }
      users.set(data.email, user)
      return user
    },
    async findUserByEmail(email) {
      return users.get(email)
    },
    async createSession(data) {
      sessions.set(data.tokenHash, data)
    },
    async deleteSession(hash) {
      sessions.delete(hash)
    },
    async findSession(hash) {
      const session = sessions.get(hash)
      if (!session || session.expiresAt <= new Date()) return null
      const user = [...users.values()].find((item) => item._id === session.user)
      return user ? { ...session, user } : null
    },
    async findUserById(id) {
      return [...users.values()].find((item) => item._id === id) ?? null
    },
    async updatePasswordHash(id, passwordHash) {
      const user = [...users.values()].find((item) => item._id === id)
      if (user) user.passwordHash = passwordHash
    },
    async deleteUserSessions(userId, keepTokenHash) {
      for (const [hash, session] of sessions)
        if (session.user === userId && hash !== keepTokenHash) sessions.delete(hash)
    },
    async deleteAccount(userId) {
      for (const [hash, session] of sessions) if (session.user === userId) sessions.delete(hash)
      for (const [email, user] of users) if (user._id === userId) users.delete(email)
    },
    // Map order is creation order, so the newest sessions are last.
    async trimUserSessions(userId, keep) {
      const mine = [...sessions].filter(([, session]) => session.user === userId)
      for (const [hash] of mine.slice(0, Math.max(0, mine.length - keep))) sessions.delete(hash)
    },
  }
}

async function fixture(t, options = {}) {
  const store = options.store || memoryStore()
  const app = express()
  app.set('trust proxy', options.trustProxy ?? false)
  app.use('/api/auth', createAuthRouter({ store, ...options }))
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const base = `http://127.0.0.1:${server.address().port}/api/auth`
  const request = (path, { body, rawBody, cookie, headers = {}, ...rest } = {}) =>
    fetch(`${base}${path}`, {
      method: body === undefined && rawBody === undefined ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CNP-Request': '1',
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers,
      },
      ...(rawBody !== undefined
        ? { body: rawBody }
        : body === undefined
          ? {}
          : { body: JSON.stringify(body) }),
      ...rest,
    })
  return { request, store }
}

function cookieOf(response) {
  return response.headers.get('set-cookie')?.split(';')[0]
}

// GET /me always answers 200; `user` is null for guests and ended sessions.
async function currentUser(request, cookie) {
  const response = await request('/me', cookie ? { cookie } : {})
  assert.equal(response.status, 200)
  return (await response.json()).user
}

test('passwords use unique salts and verify without storing plaintext', async () => {
  const first = await hashPassword(credentials.password)
  const second = await hashPassword(credentials.password)
  assert.notEqual(first, second)
  assert.equal(first.includes(credentials.password), false)
  assert.equal(await verifyPassword(credentials.password, first), true)
  assert.equal(await verifyPassword('incorrect', first), false)
  assert.equal(await verifyPassword(credentials.password), false)
})

test('signup, refresh, login rotation, and logout use a revocable private cookie', async (t) => {
  const { request, store } = await fixture(t)
  assert.equal(await currentUser(request), null)
  const signup = await request('/signup', {
    body: { ...credentials, email: '  ALEX@EXAMPLE.COM  ' },
  })
  assert.equal(signup.status, 201)
  assert.match(signup.headers.get('set-cookie'), /HttpOnly/)
  assert.match(signup.headers.get('set-cookie'), /SameSite=Lax/)
  assert.match(signup.headers.get('set-cookie'), /Path=\/api/)
  assert.match(signup.headers.get('set-cookie'), /Max-Age=604800/)
  assert.equal(signup.headers.get('cache-control'), 'no-store')
  const payload = await signup.json()
  assert.deepEqual(Object.keys(payload.user).sort(), ['email', 'id', 'name'])
  assert.equal(payload.user.email, credentials.email)
  const firstCookie = cookieOf(signup)
  const rawToken = firstCookie.split('=')[1]
  assert.equal(store.sessions.has(tokenHash(rawToken)), true)
  assert.equal(store.sessions.has(rawToken), false)
  assert.deepEqual(await (await request('/me', { cookie: firstCookie })).json(), payload)
  const duplicate = await request('/signup', { body: credentials })
  assert.equal(duplicate.status, 409)
  const login = await request('/login', { body: credentials, cookie: firstCookie })
  assert.equal(login.status, 200)
  const secondCookie = cookieOf(login)
  assert.notEqual(firstCookie, secondCookie)
  assert.equal(await currentUser(request, firstCookie), null)
  assert.notEqual(await currentUser(request, secondCookie), null)
  const logout = await request('/logout', { body: {}, cookie: secondCookie })
  assert.equal(logout.status, 204)
  assert.match(logout.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/)
  assert.equal(await currentUser(request, secondCookie), null)
  assert.equal(store.sessions.size, 0)
})

test('wrong passwords, unknown accounts, expired and tampered sessions are rejected', async (t) => {
  const { request, store } = await fixture(t)
  const signup = await request('/signup', { body: credentials })
  const cookie = cookieOf(signup)
  const wrong = await request('/login', { body: { ...credentials, password: 'wrong' } })
  const unknown = await request('/login', {
    body: { ...credentials, email: 'missing@example.com' },
  })
  assert.equal(wrong.status, 401)
  assert.equal(unknown.status, 401)
  assert.deepEqual(await wrong.json(), await unknown.json())
  assert.equal(wrong.headers.get('set-cookie'), null)
  assert.equal(await currentUser(request, 'cnp_session=invalid'), null)
  for (const session of store.sessions.values()) session.expiresAt = new Date(0)
  assert.equal(await currentUser(request, cookie), null)
})

test('validates names, emails, password limits, and injection-shaped credentials before database writes', async (t) => {
  const { request, store } = await fixture(t)
  for (const body of [
    {},
    { ...credentials, name: ' ' },
    { ...credentials, email: { $ne: null } },
    { ...credentials, password: 'short' },
    { ...credentials, password: 'x'.repeat(129) },
    // Easy to guess (plan task S8): common, repeated, keyboard, or the person's own email.
    { ...credentials, password: 'Password1234' },
    { ...credentials, password: 'qwertyuiop123' },
    { ...credentials, password: 'alexalexalexalex' },
    { ...credentials, password: 'alex!@#$example' },
  ]) {
    const response = await request('/signup', { body })
    assert.equal(response.status, 400)
    assert.ok(Object.keys((await response.json()).fields).length)
  }
  assert.equal(store.users.size, 0)
  assert.equal(
    (await request('/login', { body: { email: credentials.email, password: { $gt: '' } } })).status,
    400,
  )
})

test('rejects cross-origin mutations and requests without the CSRF header', async (t) => {
  const { request, store } = await fixture(t)
  for (const path of ['/signup', '/login', '/logout']) {
    assert.equal(
      (await request(path, { body: credentials, headers: { Origin: 'https://untrusted.example' } }))
        .status,
      403,
    )
    assert.equal(
      (await request(path, { body: credentials, headers: { 'X-CNP-Request': '' } })).status,
      403,
    )
    assert.equal(
      (await request(path, { body: credentials, headers: { 'Content-Type': 'text/plain' } }))
        .status,
      403,
    )
  }
  assert.equal(store.users.size, 0)
  assert.equal(
    (await request('/signup', { body: credentials, headers: { Origin: env.CLIENT_ORIGIN } }))
      .status,
    201,
  )
})

test('rate limits signup and login attempts together', async (t) => {
  const { request } = await fixture(t, { limit: 2 })
  await request('/login', { body: {} })
  await request('/signup', { body: {} })
  const blocked = await request('/login', { body: {} })
  assert.equal(blocked.status, 429)
  assert.ok(blocked.headers.get('retry-after'))
})

test('guest session checks answer 200 without touching the database', async (t) => {
  const store = {
    ...memoryStore(),
    ready: async () => {
      throw Object.assign(new Error('database down'), { statusCode: 503 })
    },
  }
  const { request } = await fixture(t, { store })
  const response = await request('/me')
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { user: null })
  assert.equal(response.headers.get('cache-control'), 'no-store')
})

test('an ended session is reported as signed out and its cookie is cleared', async (t) => {
  const { request, store } = await fixture(t)
  const cookie = cookieOf(await request('/signup', { body: credentials }))
  store.sessions.clear()
  const response = await request('/me', { cookie })
  assert.deepEqual(await response.json(), { user: null })
  assert.match(response.headers.get('set-cookie'), /cnp_session=;.*Expires=Thu, 01 Jan 1970/)
})

test('behind one proxy, failed attempts are limited per client IP and cannot be spoofed', async (t) => {
  const { request } = await fixture(t, { limit: 2, trustProxy: 1 })
  // The proxy appends the real client IP last; anything before it is client-controlled.
  const from = (ip, spoofed = '203.0.113.99') => ({
    headers: { 'X-Forwarded-For': `${spoofed}, ${ip}` },
  })
  await request('/login', { body: {}, ...from('198.51.100.1', 'a') })
  await request('/login', { body: {}, ...from('198.51.100.1', 'b') })
  // A new spoofed first entry does not give the same client a fresh bucket.
  assert.equal((await request('/login', { body: {}, ...from('198.51.100.1', 'c') })).status, 429)
  // A different client is not locked out by someone else's failures.
  assert.equal((await request('/login', { body: {}, ...from('198.51.100.2') })).status, 400)
})

test('successful logins do not use up the attempt budget', async (t) => {
  const { request } = await fixture(t, { limit: 2 })
  assert.equal((await request('/signup', { body: credentials })).status, 201)
  for (let i = 0; i < 4; i++) {
    assert.equal((await request('/login', { body: credentials })).status, 200)
  }
})

test('failed logins are also limited per account, across many IPs', async (t) => {
  const { request } = await fixture(t, { limit: 100, emailLimit: 2, trustProxy: 1 })
  await request('/signup', { body: credentials })
  const attempt = (ip, email = credentials.email) =>
    request('/login', {
      body: { email, password: 'wrong-password' },
      headers: { 'X-Forwarded-For': ip },
    })
  assert.equal((await attempt('198.51.100.1')).status, 401)
  assert.equal((await attempt('198.51.100.2', ` ${credentials.email.toUpperCase()} `)).status, 401)
  const blocked = await attempt('198.51.100.3')
  assert.equal(blocked.status, 429)
  assert.match((await blocked.json()).message, /this account/)
  // Other accounts are unaffected.
  assert.equal((await attempt('198.51.100.3', 'someone-else@example.com')).status, 401)
})

test('one IP can only create a limited number of accounts', async (t) => {
  const { request } = await fixture(t, { signupLimit: 2 })
  const signup = (n) =>
    request('/signup', { body: { ...credentials, email: `user${n}@example.com` } })
  assert.equal((await signup(1)).status, 201)
  assert.equal((await signup(2)).status, 201)
  assert.equal((await signup(3)).status, 429)
})

test('production sessions require HTTPS, and server errors do not reveal secrets', async (t) => {
  const { request, store } = await fixture(t, { production: true })
  const signup = await request('/signup', { body: credentials })
  assert.match(signup.headers.get('set-cookie'), /Secure/)
  store.ready = async () => {
    throw Object.assign(new Error('private connection details'), { statusCode: 503 })
  }
  const failed = await request('/login', { body: credentials })
  assert.equal(failed.status, 503)
  assert.equal(JSON.stringify(await failed.json()).includes('private'), false)
})

test('malformed and oversized JSON receive safe errors', async (t) => {
  const { request } = await fixture(t)
  const malformed = await request('/signup', { rawBody: '{"password": unquoted-secret}' })
  assert.equal(malformed.status, 400)
  const message = await malformed.json()
  assert.equal(JSON.stringify(message).includes('unquoted-secret'), false)
  assert.equal('stack' in message, false)
  assert.equal(
    (await request('/signup', { body: { ...credentials, name: 'x'.repeat(9000) } })).status,
    413,
  )
})

test('the real database adapter fails promptly while MongoDB is disconnected', async () => {
  await assert.rejects(authStore.ready(), { statusCode: 503 })
})

test('separate accounts cannot use each other’s sessions', async (t) => {
  const { request } = await fixture(t)
  const alice = await request('/signup', { body: credentials })
  const bob = await request('/signup', {
    body: { ...credentials, name: 'Bob', email: 'bob@example.com' },
  })
  const first = (await (await request('/me', { cookie: cookieOf(alice) })).json()).user
  const second = (await (await request('/me', { cookie: cookieOf(bob) })).json()).user
  assert.notEqual(first.id, second.id)
  assert.equal(first.email, credentials.email)
  assert.equal(second.email, 'bob@example.com')
  await request('/logout', { body: {}, cookie: cookieOf(alice) })
  assert.notEqual(await currentUser(request, cookieOf(bob)), null)
})

test(
  'MongoDB account lifecycle and unique email index',
  { skip: process.env.AUTH_MONGO_TEST !== '1', timeout: 45000 },
  async (t) => {
    const mongoose = require('mongoose')
    const User = require('../src/models/User')
    const Session = require('../src/models/Session')
    const email = `auth-check-${randomUUID()}@example.invalid`
    try {
      await mongoose.connect(env.MONGO_URI, {
        serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000,
      })
    } catch (error) {
      assert.fail(`MongoDB connection failed (${error.name}); credentials hidden`)
    }
    t.after(async () => {
      try {
        const created = await User.findOne({ email })
        if (created) {
          await Session.deleteMany({ user: created._id })
          await User.deleteOne({ _id: created._id, email })
        }
      } finally {
        await mongoose.disconnect()
      }
    })
    const { request } = await fixture(t, { store: authStore })
    const body = { ...credentials, email, password: randomUUID() }
    const signup = await request('/signup', { body })
    assert.equal(signup.status, 201)
    const record = await User.findOne({ email }).select('+passwordHash')
    assert.ok(record)
    assert.equal(await verifyPassword(body.password, record.passwordHash), true)
    assert.equal((await User.findOne({ email })).passwordHash, undefined)
    assert.equal(
      (await request('/signup', { body: { ...body, email: email.toUpperCase() } })).status,
      409,
    )
    const cookie = cookieOf(signup)
    assert.notEqual(await currentUser(request, cookie), null)
    await request('/logout', { body: {}, cookie })
    assert.equal(await currentUser(request, cookie), null)
    const login = await request('/login', { body })
    assert.equal(login.status, 200)
    await Session.updateMany({ user: record._id }, { $set: { expiresAt: new Date(0) } })
    assert.equal(await currentUser(request, cookieOf(login)), null)
  },
)

test('a burst of sign-ins beyond the hashing queue gets a 503 with Retry-After', async (t) => {
  const busy = Object.assign(new Error('busy'), { statusCode: 503, code: 'HASH_BUSY' })
  const passwords = {
    hashPassword: async () => {
      throw busy
    },
    verifyPassword: async () => {
      throw busy
    },
  }
  const { request, store } = await fixture(t, { passwords })
  for (const path of ['/signup', '/login']) {
    const response = await request(path, { body: credentials })
    assert.equal(response.status, 503)
    assert.equal(response.headers.get('retry-after'), '5')
    assert.match((await response.json()).message, /try again in a few seconds/)
  }
  assert.equal(store.users.size, 0)
})

test('unknown emails run the same password check as known ones (no timing oracle)', async (t) => {
  const checked = []
  const passwords = {
    hashPassword,
    verifyPassword: async (password, stored) => {
      checked.push(stored === undefined ? 'dummy' : 'real')
      return verifyPassword(password, stored)
    },
  }
  const { request } = await fixture(t, { passwords })
  await request('/signup', { body: credentials })
  assert.equal(
    (await request('/login', { body: { ...credentials, password: 'wrong' } })).status,
    401,
  )
  assert.equal(
    (await request('/login', { body: { ...credentials, email: 'nobody@example.com' } })).status,
    401,
  )
  assert.deepEqual(checked, ['real', 'dummy'])
})

test('signup stores a cleaned name and refuses look-alike emails; sign-in rules are unchanged', async (t) => {
  const { request, store } = await fixture(t)
  const lookalike = await request('/signup', {
    body: { ...credentials, email: '\u0430lex@example.com' },
  })
  assert.equal(lookalike.status, 400)
  assert.ok((await lookalike.json()).fields.email)
  const markup = await request('/signup', { body: { ...credentials, name: '<b>Alex</b>' } })
  assert.equal(markup.status, 400)
  assert.ok((await markup.json()).fields.name)

  const created = await request('/signup', {
    body: { ...credentials, name: ' A\u202elex\u0000  Chen ' },
  })
  assert.equal(created.status, 201)
  assert.equal((await created.json()).user.name, 'Alex Chen')
  assert.equal(store.users.get(credentials.email).name, 'Alex Chen')

  // An older account with a non-ASCII email can still sign in.
  store.users.set('zo\u00eb@example.com', {
    ...store.users.get(credentials.email),
    _id: 'legacy',
    email: 'zo\u00eb@example.com',
  })
  const legacy = await request('/login', {
    body: { ...credentials, email: 'Zo\u00eb@example.com' },
  })
  assert.equal(legacy.status, 200)
})

// Security regression cases from the round-2 probe (AGENT_NOTES issue 73, plan task S23).
test('signup ignores mass-assignment fields and prototype keys', async (t) => {
  const { request, store } = await fixture(t)
  const response = await request('/signup', {
    rawBody: JSON.stringify({
      ...credentials,
      isAdmin: true,
      role: 'admin',
      _id: 'chosen-id',
      passwordHash: 'scrypt:attacker',
      emailVerified: true,
    }).replace(/^\{/, '{"__proto__":{"isAdmin":true},"constructor":{"prototype":{"polluted":1}},'),
  })
  assert.equal(response.status, 201)
  const stored = store.users.get(credentials.email)
  assert.deepEqual(Object.keys(stored).sort(), ['_id', 'email', 'name', 'passwordHash'])
  assert.notEqual(stored._id, 'chosen-id')
  assert.match(stored.passwordHash, /^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/)
  assert.equal({}.isAdmin, undefined)
  assert.equal({}.polluted, undefined)
  assert.deepEqual(Object.keys((await response.json()).user).sort(), ['email', 'id', 'name'])
})

test('hostile credential shapes are refused before any lookup or hashing', async (t) => {
  let hashed = 0
  const passwords = {
    hashPassword: async (value) => (hashed++, hashPassword(value)),
    verifyPassword: async (...args) => (hashed++, verifyPassword(...args)),
  }
  const { request, store } = await fixture(t, { passwords })
  for (const email of [['alex@example.com'], 'alex@example.com\nBcc: x@y.z', 'a@b@c.com', '']) {
    for (const path of ['/signup', '/login']) {
      const response = await request(path, { body: { ...credentials, email } })
      assert.equal(response.status, 400, `${path} ${JSON.stringify(email)}`)
    }
  }
  const deep = '['.repeat(3500) + ']'.repeat(3500)
  const nested = await request('/login', { rawBody: `{"email":${deep}}` })
  assert.equal(nested.status, 400)
  assert.equal(hashed, 0)
  assert.equal(store.users.size, 0)
})

test('a forged session cookie of the right length is treated as signed out', async (t) => {
  const { request } = await fixture(t)
  await request('/signup', { body: credentials })
  assert.equal(await currentUser(request, `cnp_session=${'A'.repeat(43)}`), null)
})

// AGENT_NOTES issue 66: a planted second cookie must not choose the session.
test('two session cookies count as signed out, and sign-out revokes both', async (t) => {
  const { request, store } = await fixture(t)
  const alice = cookieOf(await request('/signup', { body: credentials }))
  const bob = cookieOf(
    await request('/signup', { body: { ...credentials, name: 'Bob', email: 'bob@example.com' } }),
  )
  // Either order: the browser is not signed in to Bob's (or Alice's) account.
  assert.equal(await currentUser(request, `${bob}; ${alice}`), null)
  assert.equal(await currentUser(request, `${alice}; ${bob}`), null)
  assert.equal(await currentUser(request, `${alice}; cnp_session=junk`), null)
  // One cookie still works, alongside unrelated cookies.
  assert.equal((await currentUser(request, `theme=dark; ${alice}`)).email, credentials.email)

  assert.equal(store.sessions.size, 2)
  const logout = await request('/logout', { body: {}, cookie: `${alice}; ${bob}` })
  assert.equal(logout.status, 204)
  assert.equal(store.sessions.size, 0)
})

test('signing in replaces every session the browser presented', async (t) => {
  const { request, store } = await fixture(t)
  const first = cookieOf(await request('/signup', { body: credentials }))
  const second = cookieOf(await request('/login', { body: credentials }))
  assert.equal(store.sessions.size, 2)
  const third = await request('/login', { body: credentials, cookie: `${first}; ${second}` })
  assert.equal(third.status, 200)
  assert.equal(store.sessions.size, 1)
  assert.equal((await currentUser(request, cookieOf(third))).email, credentials.email)
})

test('an easy-to-guess password at sign-up gets a helpful reason; login is not affected', async (t) => {
  const { request } = await fixture(t)
  const response = await request('/signup', { body: { ...credentials, password: 'password12345' } })
  assert.equal(response.status, 400)
  assert.match((await response.json()).fields.password, /very common password/)
  assert.equal(
    (await request('/login', { body: { email: credentials.email, password: 'password12345' } }))
      .status,
    401,
  )
})

test('S7: signing in again keeps only the newest sessions per account', async (t) => {
  const { request, store } = await fixture(t, { maxSessions: 3 })
  const first = cookieOf(await request('/signup', { body: credentials }))
  const login = () =>
    request('/login', { body: { email: credentials.email, password: credentials.password } })
  const cookies = [first]
  for (let index = 0; index < 3; index++) cookies.push(cookieOf(await login()))
  assert.equal(store.sessions.size, 3)
  assert.equal(await currentUser(request, cookies[0]), null)
  for (const cookie of cookies.slice(1))
    assert.equal((await currentUser(request, cookie)).email, credentials.email)
})

test('S7: sign out everywhere ends every session of the account, and only that account', async (t) => {
  const { request, store } = await fixture(t)
  const mine = cookieOf(await request('/signup', { body: credentials }))
  const other = cookieOf(
    await request('/login', { body: { email: credentials.email, password: credentials.password } }),
  )
  const someoneElse = cookieOf(
    await request('/signup', {
      body: { ...credentials, email: 'sam@example.com', name: 'Sam Lee' },
    }),
  )
  assert.equal((await request('/logout-everywhere', { body: {} })).status, 401)
  const response = await request('/logout-everywhere', { body: {}, cookie: mine })
  assert.equal(response.status, 204)
  assert.match(response.headers.get('set-cookie'), /cnp_session=;/)
  assert.equal(await currentUser(request, mine), null)
  assert.equal(await currentUser(request, other), null)
  assert.equal((await currentUser(request, someoneElse)).email, 'sam@example.com')
  assert.equal(store.sessions.size, 1)
})

test('S7: changing the password needs the current one, follows the rules, and ends other sessions', async (t) => {
  const { request } = await fixture(t)
  const here = cookieOf(await request('/signup', { body: credentials }))
  const elsewhere = cookieOf(
    await request('/login', { body: { email: credentials.email, password: credentials.password } }),
  )
  const change = (body, cookie = here) => request('/password', { body, cookie })
  const newPassword = 'violet canyon breakfast 7'
  assert.equal(
    (await change({ currentPassword: credentials.password, newPassword }, null)).status,
    401,
  )
  for (const [body, field] of [
    [{ currentPassword: '', newPassword }, 'currentPassword'],
    [{ currentPassword: credentials.password, newPassword: 'short' }, 'newPassword'],
    [{ currentPassword: credentials.password, newPassword: 'password12345' }, 'newPassword'],
    [{ currentPassword: credentials.password, newPassword: credentials.password }, 'newPassword'],
    [{ currentPassword: 'not the password', newPassword }, 'currentPassword'],
  ]) {
    const response = await change(body)
    assert.equal(response.status, 400, JSON.stringify(body))
    assert.ok((await response.json()).fields[field], field)
  }
  // Nothing changed yet: both sessions and the old password still work.
  assert.ok(await currentUser(request, elsewhere))
  const response = await change({ currentPassword: credentials.password, newPassword })
  assert.equal(response.status, 200)
  assert.equal((await response.json()).user.email, credentials.email)
  assert.ok(await currentUser(request, here))
  assert.equal(await currentUser(request, elsewhere), null)
  const login = (password) => request('/login', { body: { email: credentials.email, password } })
  assert.equal((await login(credentials.password)).status, 401)
  assert.equal((await login(newPassword)).status, 200)
})

test('S7: wrong current passwords are rate limited per session', async (t) => {
  const { request } = await fixture(t, { passwordLimit: 2 })
  const cookie = cookieOf(await request('/signup', { body: credentials }))
  const wrong = () =>
    request('/password', {
      body: { currentPassword: 'not the password', newPassword: 'violet canyon breakfast 7' },
      cookie,
    })
  assert.equal((await wrong()).status, 400)
  assert.equal((await wrong()).status, 400)
  assert.equal((await wrong()).status, 429)
})

test('deleting your account needs your password, then removes it and every session', async (t) => {
  const { request, store } = await fixture(t)
  const here = cookieOf(await request('/signup', { body: credentials }))
  const elsewhere = cookieOf(
    await request('/login', { body: { email: credentials.email, password: credentials.password } }),
  )
  const someoneElse = cookieOf(
    await request('/signup', {
      body: { ...credentials, email: 'sam@example.com', name: 'Sam Lee' },
    }),
  )
  const remove = (body, cookie = here) => request('/delete-account', { body, cookie })
  assert.equal((await remove({ password: credentials.password }, null)).status, 401)
  for (const body of [{}, { password: '' }, { password: 'not the password' }]) {
    const response = await remove(body)
    assert.equal(response.status, 400, JSON.stringify(body))
    assert.ok((await response.json()).fields.password)
  }
  assert.ok(await currentUser(request, here)) // nothing deleted yet
  const response = await remove({ password: credentials.password })
  assert.equal(response.status, 204)
  assert.match(response.headers.get('set-cookie'), /cnp_session=;/)
  assert.equal(await currentUser(request, here), null)
  assert.equal(await currentUser(request, elsewhere), null)
  const login = await request('/login', {
    body: { email: credentials.email, password: credentials.password },
  })
  assert.equal(login.status, 401)
  // The address can be used again, and other accounts are untouched.
  assert.equal((await request('/signup', { body: credentials })).status, 201)
  assert.equal((await currentUser(request, someoneElse)).email, 'sam@example.com')
  assert.equal(store.users.size, 2)
})

test('wrong passwords when deleting an account are rate limited', async (t) => {
  const { request } = await fixture(t, { passwordLimit: 2 })
  const cookie = cookieOf(await request('/signup', { body: credentials }))
  const wrong = () => request('/delete-account', { body: { password: 'nope nope' }, cookie })
  assert.equal((await wrong()).status, 400)
  assert.equal((await wrong()).status, 400)
  assert.equal((await wrong()).status, 429)
})

test('a body in an unsupported charset or encoding gets a 415, not a 500', async (t) => {
  const { request } = await fixture(t)
  const latin1 = await request('/login', {
    body: credentials,
    headers: { 'Content-Type': 'application/json; charset=latin1' },
  })
  assert.equal(latin1.status, 415)
  assert.equal((await latin1.json()).message, 'Unsupported content type.')
  const compressed = await request('/login', {
    body: credentials,
    headers: { 'Content-Encoding': 'br-unknown' },
  })
  assert.equal(compressed.status, 415)
})

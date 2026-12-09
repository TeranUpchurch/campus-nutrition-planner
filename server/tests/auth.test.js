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
  }
}

async function fixture(t, options = {}) {
  const store = options.store || memoryStore()
  const app = express()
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
  assert.equal((await request('/me')).status, 401)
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
  assert.equal((await request('/me', { cookie: firstCookie })).status, 401)
  assert.equal((await request('/me', { cookie: secondCookie })).status, 200)
  const logout = await request('/logout', { body: {}, cookie: secondCookie })
  assert.equal(logout.status, 204)
  assert.match(logout.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/)
  assert.equal((await request('/me', { cookie: secondCookie })).status, 401)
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
  assert.equal((await request('/me', { cookie: 'cnp_session=invalid' })).status, 401)
  for (const session of store.sessions.values()) session.expiresAt = new Date(0)
  assert.equal((await request('/me', { cookie })).status, 401)
})

test('validates names, emails, password limits, and injection-shaped credentials before database writes', async (t) => {
  const { request, store } = await fixture(t)
  for (const body of [
    {},
    { ...credentials, name: ' ' },
    { ...credentials, email: { $ne: null } },
    { ...credentials, password: 'short' },
    { ...credentials, password: 'x'.repeat(129) },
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
  assert.equal((await request('/me', { cookie: cookieOf(bob) })).status, 200)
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
    assert.equal((await request('/me', { cookie })).status, 200)
    await request('/logout', { body: {}, cookie })
    assert.equal((await request('/me', { cookie })).status, 401)
    const login = await request('/login', { body })
    assert.equal(login.status, 200)
    await Session.updateMany({ user: record._id }, { $set: { expiresAt: new Date(0) } })
    assert.equal((await request('/me', { cookie: cookieOf(login) })).status, 401)
  },
)
